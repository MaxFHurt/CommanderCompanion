// Card rules batch 73 (agent B): each new wording played through the real engine.
//   node tests/node/b324.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(324);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, definitionFor } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { gatherRequirements } from '../../src/game/requirements.js';
import { cardHasKeyword } from '../../src/engine/combat.js';
import { settle as flowSettle } from '../../src/game/flow.js';
import { abilityRows } from '../../src/game/legal.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b324-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return (t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c.instanceId) || c;
}
function base(n = 2) {
  const t = newGame(Array(n).fill('simic')); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
const creature = (t, i, name, p = 2, tough = 2, type = 'Creature — Bear', zone = 'battlefield', x = {}) => mk(t, i, zone, SC(name, type, x.text || '', { p: String(p), t: String(tough), ...x }));
const bf = (t, i) => t.P(i).deck.battlefield;
const has = (list, c) => list.some(x => x.instanceId === c.instanceId);
const top = (t, i, cards) => { const lib = t.P(i).deck.remainingLibrary; for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); s.made = c; } return cards.map(s => s.made); };
const idx = (t, pid) => t.game.players.findIndex(p => p.playerId === pid);
const def = (d, v) => (v !== undefined ? v : d.kind === 'confirm' ? true : d.kind === 'choose-many' ? d.options.slice(0, d.max).map(o => o.id) : d.allowNone ? d.options[0]?.id ?? null : d.options[0].id);

/** Compile `text`, gather its choices with `pick(decision)`, and apply it. */
function play(t, text, name, { bindings = {}, pick = () => undefined, source = null } = {}) {
  const r = compileEffectText(text, { sourceName: name });
  if (!r.supported) throw new Error(`unsupported: ${text} -> ${JSON.stringify(r.unsupported)}`);
  const me = t.P(0), asked = [], b = { sourceId: source, ...bindings };
  const ask = (key, build) => { const d = build(); asked.push(d); return def(d, pick(d)); };
  if (r.requirements.length) gatherRequirements(t.game, { player: me, sourceName: name, cancellable: false }, r.requirements, b, ask, 'x');
  applyEffects(t.game, me.playerId, structuredClone(r.effects), b);
  return { r, b, asked };
}
const auto = (name, type, text, x) => analyzeDefinitionSupport(scryfallToDefinition(SC(name, type, text, x)));
function settle(t, pick = () => undefined, log = []) {
  for (let n = 0; n < 40; n++) {
    const d = t.decision();
    if (d) { log.push(d); t.answer(def(d, pick(d))); continue; }
    if (!t.game.flow.priority?.holderId || !(t.game.stack || []).length) break;
    t.do(idx(t, t.game.flow.priority.holderId), { type: 'pass' });
  }
  return log;
}
function flush(t, pick) {
  const log = [];
  for (let n = 0; n < 8 && ((t.game.pendingTriggers || []).length || (t.game.stack || []).length) && !t.decision(); n++) {
    if (!t.game.flow.priority?.holderId) t.game.flow.priority = { holderId: t.P(0).playerId, passed: [] };
    t.do(idx(t, t.game.flow.priority.holderId), { type: 'pass' }); settle(t, pick, log);
  }
  return settle(t, pick, log);
}

// The real path: cast or activate through the controller, answering each question.
function drive(t, a = {}) {
  const asked = [];
  for (let i = 0; i < 80; i++) {
    flowSettle(t.game); t.passAll();
    const d = t.decision();
    if (!d) break;
    asked.push(d);
    let v = d.kind === 'number' && a.X !== undefined ? a.X : undefined;
    for (const [k, x] of Object.entries(a)) if (k !== 'X' && d.key.includes(k)) v = typeof x === 'function' ? x(d) : x;
    if (v === undefined) v = d.kind === 'confirm' ? true : d.kind === 'choose-many' ? (d.options || []).slice(0, d.min || 0).map(o => o.id) : d.kind === 'number' ? d.min || 0 : d.allowNone ? null : d.options?.find(o => !o.disabled)?.id;
    const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false });
    if (!r.ok) throw new Error(`answer ${d.key}: ${r.error} ${JSON.stringify(v)}`);
  }
  return asked;
}
const mana = t => { for (const c of ['W', 'U', 'B', 'R', 'G', 'C']) t.edit({ kind: 'mana', playerId: t.P(0).playerId, color: c, delta: 20, amount: 20 }); };
const cast = (t, card, a) => { mana(t); const r = t.ctl.dispatch({ type: 'play', instanceId: card.instanceId }, t.as(0)); if (!r.ok) throw new Error(`cast: ${r.error}`); return drive(t, a); };
const activate = (t, card, re, a) => { mana(t); const row = abilityRows(t.game, t.P(0), card).find(x => re.test(x.ability.text || '')); if (!row) throw new Error(`no ability ${re}`); const r = t.ctl.dispatch({ type: 'activate', instanceId: card.instanceId, abilityId: row.ability.id }, t.as(0)); if (!r.ok) throw new Error(`activate: ${r.error}`); return drive(t, a); };

section('near-misses stay by hand');
for (const s of [
  'Choose up to two creatures. Destroy the rest.',
  'Exile the top card of your library. If it\'s a land card, you may put it onto the battlefield. If you do, repeat this process.',
  'Creatures you control with power less than Someone\'s power gain indestructible until end of turn.',
  'Incubate 2 X times.',
]) check(`by hand: ${s}`, !compileEffectText(s, { sourceName: 'Test Card' }).supported, JSON.stringify(compileEffectText(s, { sourceName: 'Test Card' }).effects));

section('Duneblast');
{
  const t = base(), a = creature(t, 0, 'Keep'), b = creature(t, 1, 'Gone'), c = creature(t, 1, 'Hard', 3, 3, 'Creature — Bear', 'battlefield', { text: 'Indestructible', keywords: ['Indestructible'] });
  play(t, 'Choose up to one creature. Destroy the rest.', 'Duneblast', { pick: () => a.instanceId });
  check('the chosen creature and the indestructible one stay', has(bf(t, 0), a) && has(bf(t, 1), c) && !has(bf(t, 1), b));
  const t2 = base(), a2 = creature(t2, 0, 'Also gone');
  play(t2, 'Choose up to one creature. Destroy the rest.', 'Duneblast', { pick: () => null });
  check('choosing none destroys all', !has(bf(t2, 0), a2));
}

section('Primal Surge');
{
  const text = "Exile the top card of your library. If it's a permanent card, you may put it onto the battlefield. If you do, repeat this process.";
  const t = base();
  const [c1, c2, c3, c4] = top(t, 0, [SC('One', 'Creature — Bear', '', { p: '1', t: '1' }), SC('Two', 'Artifact'), SC('Bolt', 'Instant', 'Draw a card.'), SC('Four', 'Creature — Bear', '', { p: '1', t: '1' })]);
  play(t, text, 'Primal Surge');
  check('permanents enter until a nonpermanent', has(bf(t, 0), c1) && has(bf(t, 0), c2) && has(t.P(0).deck.exile, c3) && has(t.P(0).deck.remainingLibrary, c4));
  const t2 = base();
  const [d1, d2] = top(t2, 0, [SC('One', 'Artifact'), SC('Two', 'Artifact')]);
  play(t2, text, 'Primal Surge', { pick: d => (d.kind === 'confirm' ? false : undefined) });
  check('declining leaves it exiled and stops', has(t2.P(0).deck.exile, d1) && has(t2.P(0).deck.remainingLibrary, d2));
  const t3 = base(), host = creature(t3, 0, 'Host');
  const [au, next] = top(t3, 0, [SC('Aura', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +1/+1.'), SC('Bolt', 'Instant', 'Draw a card.')]);
  play(t3, text, 'Primal Surge', { pick: d => (d.kind === 'choose-one' ? host.instanceId : undefined) });
  check('an Aura enters attached', bf(t3, 0).find(x => x.instanceId === au.instanceId)?.attachedTo === host.instanceId && has(t3.P(0).deck.exile, next));
}

section('Tasigur: the opponent picks, milled cards included');
{
  const t = base();
  const old = mk(t, 0, 'graveyard', SC('Old', 'Instant', 'Draw a card.'));
  const [m1, m2] = top(t, 0, [SC('Milled', 'Creature — Bear', '', { p: '1', t: '1' }), SC('Isle', 'Land')]);
  const { asked } = play(t, "Mill two cards, then return a nonland card of an opponent's choice from your graveyard to your hand.", 'Tasigur, the Golden Fang', { pick: () => m1.instanceId });
  check('the opponent is asked, lands are not offered', asked[0].playerId === t.P(1).playerId && !asked[0].options.some(o => o.id === m2.instanceId) && asked[0].options.some(o => o.id === old.instanceId));
  check('the chosen card returns', has(t.P(0).deck.hand, m1) && has(t.P(0).deck.graveyard, m2) && has(t.P(0).deck.graveyard, old));
}

section('Stick Together');
{
  const t = base();
  const cl = creature(t, 0, 'Cleric', 1, 1, 'Creature — Human Cleric'), cl2 = creature(t, 0, 'Cleric two', 1, 1, 'Creature — Human Cleric'), ro = creature(t, 1, 'Rogue', 1, 1, 'Creature — Human Rogue'), be = creature(t, 1, 'Bear');
  play(t, 'Each player chooses a party from among creatures they control, then sacrifices the rest. (To choose a party, choose up to one each of Cleric, Rogue, Warrior, and Wizard.)', 'Stick Together');
  check('one of each role stays, the rest go', has(bf(t, 0), cl) && !has(bf(t, 0), cl2) && has(bf(t, 1), ro) && !has(bf(t, 1), be));
}

section("Sigarda's Vanguard");
{
  const t = base(), a = creature(t, 0, 'Two', 2, 2), b = creature(t, 0, 'Also two', 2, 2), c = creature(t, 0, 'Three', 3, 3);
  const { asked } = play(t, 'Choose any number of creatures with different powers. Those creatures gain double strike until end of turn.', "Sigarda's Vanguard");
  const ds = x => cardHasKeyword(x, definitionFor(t.game, x), 'Double strike', t.game);
  check('one of each power gets double strike', ds(bf(t, 0).find(x => x.instanceId === a.instanceId)) && !ds(bf(t, 0).find(x => x.instanceId === b.instanceId)) && ds(bf(t, 0).find(x => x.instanceId === c.instanceId)), String(asked.length));
}

section('Seasons Past');
{
  const t = base();
  const a = mk(t, 0, 'graveyard', SC('One', 'Instant', '', { cmc: 1 })), b = mk(t, 0, 'graveyard', SC('One too', 'Instant', '', { cmc: 1 })), c = mk(t, 0, 'graveyard', SC('Two', 'Instant', '', { cmc: 2 }));
  play(t, "Return any number of cards with different mana values from your graveyard to your hand. Put Seasons Past on the bottom of its owner's library.", 'Seasons Past');
  check('one card per mana value returns', has(t.P(0).deck.hand, a) && !has(t.P(0).deck.hand, b) && has(t.P(0).deck.hand, c));
}

section('Coronation of Chaos, Parker Luck, Risk Factor');
{
  const t = base(), a = creature(t, 1, 'Victim');
  play(t, "Up to three target creatures can't block this turn. Goad them.", 'Coronation of Chaos', { pick: d => (d.kind === 'choose-many' ? [a.instanceId] : a.instanceId) });
  const card = bf(t, 1).find(x => x.instanceId === a.instanceId);
  check('goaded', JSON.stringify(card).toLowerCase().includes('goad'), JSON.stringify(card));
  const t2 = base(), life = i => t2.P(i).life;
  top(t2, 0, [SC('Five', 'Instant', '', { cmc: 5 })]); top(t2, 1, [SC('Two', 'Instant', '', { cmc: 2 })]);
  const l0 = life(0), l1 = life(1);
  play(t2, 'Two target players each reveal the top card of their library. They each lose life equal to the mana value of the card revealed by the other player. Then they each put the card they revealed into their hand.', 'Parker Luck',
    { pick: d => (d.kind === 'choose-many' ? [t2.P(0).playerId, t2.P(1).playerId] : undefined) });
  check('each loses the other card\'s mana value', life(0) === l0 - 2 && life(1) === l1 - 5 && t2.P(0).deck.hand.length === 1 && t2.P(1).deck.hand.length === 1, `${l0 - life(0)} ${l1 - life(1)}`);
  const text = "Target opponent may have Risk Factor deal 4 damage to them. If that player doesn't, you draw three cards.";
  for (const take of [true, false]) {
    const t3 = base(), x = t3.P(1).life, h = t3.P(0).deck.hand.length;
    play(t3, text, 'Risk Factor', { pick: d => (d.kind === 'confirm' ? take : undefined) });
    check(`Risk Factor, ${take ? 'taken' : 'refused'}`, take ? t3.P(1).life === x - 4 && t3.P(0).deck.hand.length === h : t3.P(1).life === x && t3.P(0).deck.hand.length === h + 3);
  }
}

section('Faerie Slumber Party');
{
  const t = base(3); creature(t, 0, 'Mine'); creature(t, 1, 'Theirs'); creature(t, 1, 'Theirs too');
  play(t, 'Return all creatures to their owners\' hands. For each opponent who controlled a creature returned this way, you create two 1/1 blue Faerie creature tokens with flying and "This token can block only creatures with flying."', 'Faerie Slumber Party');
  check('two Faeries for the one opponent who had creatures', bf(t, 0).filter(x => x.token).length === 2 && !bf(t, 1).length, String(bf(t, 0).length));
}

section('Smokestack and Tangle Wire on each upkeep');
for (const [name, counter, text] of [
  ['Smokestack', 'soot', "At the beginning of each player's upkeep, that player sacrifices a permanent of their choice for each soot counter on this artifact."],
  ['Tangle Wire', 'fade', "At the beginning of each player's upkeep, that player taps an untapped artifact, creature, or land they control for each fade counter on this artifact."],
]) {
  const t = base(), src = mk(t, 0, 'battlefield', SC(name, 'Artifact', text));
  src.counters = { [counter]: 2 };
  const a = creature(t, 1, 'A'), b = creature(t, 1, 'B'), c = creature(t, 1, 'C');
  t.game.activePlayerId = t.P(1).playerId;
  queueTriggers(t.game, { type: 'upkeep', playerId: t.P(1).playerId });
  const log = flush(t);
  const hit = counter === 'soot' ? [a, b, c].filter(x => !has(bf(t, 1), x)).length : bf(t, 1).filter(x => x.tapped).length;
  check(`${name}: the player whose upkeep it is picks two`, hit === 2 && log.some(d => d.playerId === t.P(1).playerId), `${hit} ${log.length}`);
}

section('Angelic Aberration, Lena');
{
  const t = base(), a = creature(t, 0, 'Small', 1, 4), b = creature(t, 0, 'Big', 3, 3);
  play(t, 'Sacrifice any number of creatures each with base power or toughness 1 or less. Create that many 4/4 colorless Eldrazi Angel creature tokens with flying and vigilance.', 'Angelic Aberration');
  check('only the small one is offered and replaced', !has(bf(t, 0), a) && has(bf(t, 0), b) && bf(t, 0).filter(x => x.token).length === 1);
  const t2 = base(), s = creature(t2, 0, 'Small', 1, 1), g = creature(t2, 0, 'Big', 5, 5);
  play(t2, "Creatures you control with power less than Lena's power gain indestructible until end of turn.", 'Lena, Selfless Champion', { bindings: { sacrificedPower: 3 } });
  const ind = x => { const c = bf(t2, 0).find(y => y.instanceId === x.instanceId); return cardHasKeyword(c, definitionFor(t2.game, c), 'Indestructible', t2.game); };
  check('only smaller creatures are indestructible', ind(s) && !ind(g));
}

section("Agent's Toolkit, Progenitor Exarch, Guidelight Matrix");
{
  const t = base(), kit = mk(t, 0, 'battlefield', SC('Toolkit', 'Artifact — Clue', '')), a = creature(t, 0, 'New');
  kit.counters = { flying: 1, shield: 1 };
  play(t, 'You may move a counter from this artifact onto that creature.', "Agent's Toolkit", { source: kit.instanceId, bindings: { eventCard: a.instanceId }, pick: () => 'flying' });
  check('the chosen counter moves', !kit.counters.flying && bf(t, 0).find(x => x.instanceId === a.instanceId).counters.flying === 1 && kit.counters.shield === 1);
  const t2 = base();
  play(t2, 'Incubate 3 X times.', 'Progenitor Exarch', { bindings: { X: 2 } });
  check('two Incubators', bf(t2, 0).filter(x => x.token && x.counters?.['+1/+1'] === 3).length === 2);
  const t3 = base(), m = creature(t3, 0, 'Pony', 2, 2, 'Creature — Horse Mount');
  play(t3, 'Target Mount you control becomes saddled until end of turn.', 'Guidelight Matrix');
  check('saddled', bf(t3, 0).find(x => x.instanceId === m.instanceId).saddledTurn === t3.game.turnNumber);
}

section('Witherbloom Command');
{
  const t = base(); const [l] = top(t, 0, [SC('Isle', 'Land'), SC('a', 'Instant'), SC('b', 'Instant')]);
  play(t, 'Target player mills three cards, then you return a land card from your graveyard to your hand.', 'Witherbloom Command', { pick: d => (/player/i.test(d.title || d.prompt || '') ? t.P(0).playerId : undefined) });
  check('a land milled by it can be returned', has(t.P(0).deck.hand, l) && t.P(0).deck.graveyard.length === 2, `${t.P(0).deck.hand.length} ${t.P(0).deck.graveyard.length}`);
}

section('Desecration Demon');
for (const sac of [true, false]) {
  const t = base(), d = creature(t, 0, 'Desecration Demon', 6, 6, 'Creature — Demon', 'battlefield', { text: 'At the beginning of each combat, any opponent may sacrifice a creature of their choice. If a player does, tap this creature and put a +1/+1 counter on it.' });
  const v = creature(t, 1, 'Food');
  queueTriggers(t.game, { type: 'begin-combat', playerId: t.P(0).playerId });
  const log = flush(t, q => (q.allowNone && !sac ? null : undefined));
  const demon = bf(t, 0).find(x => x.instanceId === d.instanceId);
  check(sac ? 'sacrificed: tapped with a counter' : 'declined: nothing happens', sac ? demon.tapped && demon.counters['+1/+1'] === 1 && !has(bf(t, 1), v) : !demon.tapped && !demon.counters?.['+1/+1'] && has(bf(t, 1), v), `${log.length} ${demon.tapped}`);
}

section('Dr. Eggman, This Is How It Ends');
{
  const text = 'Draw a card. Then each opponent faces a villainous choice — That player discards a card, or you may put a Construct, Robot, or Vehicle card from your hand onto the battlefield.';
  for (const discard of [true, false]) {
    const t = base(), theirs = mk(t, 1, 'hand', SC('Theirs', 'Instant'));
    const [car] = top(t, 0, [SC('Car', 'Artifact — Vehicle', '', { p: '2', t: '2' })]);
    play(t, text, 'Dr. Eggman', { pick: d => (d.kind === 'confirm' ? discard : undefined) });
    check(discard ? 'the opponent discards' : 'the drawn Vehicle is put onto the battlefield', discard ? has(t.P(1).deck.graveyard, theirs) && has(t.P(0).deck.hand, car) : has(bf(t, 0), car) && has(t.P(1).deck.hand, theirs));
  }
  const ends = "Target creature's owner shuffles it into their library, then faces a villainous choice — They lose 5 life, or they shuffle another creature they own into their library.";
  for (const lose of [true, false]) {
    const t = base(), a = creature(t, 1, 'Target'), b = creature(t, 1, 'Other'), l = t.P(1).life;
    play(t, ends, 'This Is How It Ends', { pick: d => (d.kind === 'confirm' ? lose : d.title?.includes(t.P(0).displayName) || !d.playerId || d.playerId === t.P(0).playerId ? a.instanceId : undefined) });
    check(lose ? 'owner loses 5' : 'owner shuffles a second creature', !has(bf(t, 1), a) && (lose ? t.P(1).life === l - 5 && has(bf(t, 1), b) : t.P(1).life === l && !has(bf(t, 1), b)), `${l - t.P(1).life}`);
  }
}

section('Midnight Crusader Shuttle');
for (const sac of [true, false]) {
  const t = base(), v = creature(t, 1, 'Victim'), shuttle = creature(t, 0, 'Shuttle', 4, 4);
  t.game.phase = 'declare-attackers';
  t.game.combatState = { attackers: [{ playerId: t.P(0).playerId, instanceId: shuttle.instanceId, defenderId: t.P(1).playerId }], defenders: [t.P(1).playerId], blockers: [] };
  play(t, "Defending player faces a villainous choice — That player sacrifices a creature of their choice, or you gain control of a creature of your choice that player controls until end of turn. If you gain control of a creature this way, tap it, and it's attacking that player.", 'Midnight Crusader Shuttle',
    { source: shuttle.instanceId, bindings: { defendingPlayer: t.P(1).playerId }, pick: d => (d.kind === 'confirm' ? sac : undefined) });
  const mine = bf(t, 0).find(x => x.instanceId === v.instanceId);
  check(sac ? 'the defender sacrifices' : 'taken, tapped and attacking', sac ? !has(bf(t, 1), v) && !mine : mine?.tapped && t.game.combatState.attackers.some(x => x.instanceId === v.instanceId && x.defenderId === t.P(1).playerId));
}

section("Arena Rector, Geth, Launch the Fleet, Valgavoth's Onslaught");
{
  const rector = 'You may exile it. If you do, search your library for a planeswalker card, put it onto the battlefield, then shuffle.';
  for (const yes of [true, false]) {
    const t = base(), dead = mk(t, 0, 'graveyard', SC('Arena Rector', 'Creature — Human Cleric', '', { p: '1', t: '2' }));
    const w = mk(t, 0, 'library', SC('Walker', 'Legendary Planeswalker — Test', '+1: Draw a card.'));
    play(t, rector, 'Arena Rector', { source: dead.instanceId, pick: d => (d.kind === 'confirm' || d.kind === 'yes-no' ? yes : /may|Exile it/.test(d.prompt || '') && d.options?.some(o => o.id === 'yes') ? (yes ? 'yes' : 'no') : undefined) });
    check(yes ? 'exiled and the walker enters' : 'declined', yes ? has(t.P(0).deck.exile, dead) && has(bf(t, 0), w) : has(t.P(0).deck.graveyard, dead) && !has(bf(t, 0), w));
  }
  const t = base(), g = mk(t, 1, 'graveyard', SC('Big', 'Creature — Bear', '', { p: '3', t: '3', cmc: 3 })), before = t.P(1).deck.graveyard.length;
  play(t, "Put target artifact or creature card with mana value X from an opponent's graveyard onto the battlefield tapped under your control. Then that player mills X cards.", 'Geth, Lord of the Vault', { bindings: { X: 3 } });
  check('returns tapped under your control, owner mills X', bf(t, 0).find(x => x.instanceId === g.instanceId)?.tapped && t.P(1).deck.graveyard.length === before - 1 + 3, String(t.P(1).deck.graveyard.length));
  const t2 = base(), a = creature(t2, 0, 'A'), b = creature(t2, 0, 'B');
  play(t2, 'Until end of turn, any number of target creatures each gain "Whenever this creature attacks, create a 1/1 white Soldier creature token that\'s tapped and attacking."', 'Launch the Fleet');
  check('both get the ability', [a, b].every(c => JSON.stringify(bf(t2, 0).find(x => x.instanceId === c.instanceId)).includes('Soldier')));
  const t3 = base();
  const cards = top(t3, 0, [SC('p', 'Creature — Bear', '', { p: '5', t: '5' }), SC('q', 'Instant'), SC('r', 'Instant'), SC('s', 'Creature — Bear', '', { p: '4', t: '4' })]);
  play(t3, 'Manifest dread X times, then put X +1/+1 counters on each of those creatures.', "Valgavoth's Onslaught", { bindings: { X: 2 }, pick: d => d.options.find(o => o.id === cards[0].instanceId || o.id === cards[3].instanceId)?.id });
  const made = bf(t3, 0).filter(x => x.faceDownKind);
  check('two manifested with two counters each, the others milled', made.length === 2 && made.every(x => x.counters['+1/+1'] === 2) && has(t3.P(0).deck.graveyard, cards[1]) && has(t3.P(0).deck.graveyard, cards[2]), String(made.length));
}

section('real path: spells cast from hand');
{
  const t = base(), a = creature(t, 0, 'Keep'), b = creature(t, 1, 'Gone');
  cast(t, mk(t, 0, 'hand', SC('Duneblast', 'Sorcery', 'Choose up to one creature. Destroy the rest.', { cost: '{4}{W}{B}{G}' })), { 'b183B': a.instanceId });
  check('Duneblast cast: chosen on resolution', has(bf(t, 0), a) && !has(bf(t, 1), b));
  const t2 = base(), one = mk(t2, 0, 'graveyard', SC('One', 'Instant', '', { cmc: 1 }));
  const sp = mk(t2, 0, 'hand', SC('Seasons Past', 'Sorcery', "Return any number of cards with different mana values from your graveyard to your hand. Put Seasons Past on the bottom of its owner's library.", { cost: '{4}{G}{G}' }));
  cast(t2, sp, { 'pick0': one.instanceId, 'pick1': null });
  const lib = t2.P(0).deck.remainingLibrary;
  check('Seasons Past returns a card and goes to the bottom', has(t2.P(0).deck.hand, one) && lib.at(-1)?.instanceId === sp.instanceId);
  const t3 = base(), w = mk(t3, 0, 'hand', SC('Valgavoth\'s Onslaught', 'Sorcery', 'Manifest dread X times, then put X +1/+1 counters on each of those creatures.', { cost: '{X}{X}{G}' }));
  cast(t3, w, { X: 2 });
  check('Onslaught cast with X=2', bf(t3, 0).filter(x => x.faceDownKind && x.counters['+1/+1'] === 2).length === 2, String(bf(t3, 0).length));
  const t4 = base(), x = creature(t4, 0, 'A'), y = creature(t4, 0, 'B');
  const asked4 = cast(t4, mk(t4, 0, 'hand', SC('Launch the Fleet', 'Sorcery', 'Strive — This spell costs {1} more to cast for each target beyond the first.\nUntil end of turn, any number of target creatures each gain "Whenever this creature attacks, create a 1/1 white Soldier creature token that\'s tapped and attacking."', { cost: '{W}' })), { 'multi-target': [x.instanceId, y.instanceId] });
  check('Launch the Fleet cast with two targets', [x, y].every(c => JSON.stringify(bf(t4, 0).find(z => z.instanceId === c.instanceId)).includes('Soldier')), JSON.stringify([asked4.map(d => [d.kind, d.key]), bf(t4, 0).find(z => z.instanceId === x.instanceId)]));
  const t5 = base(); const [p1] = top(t5, 0, [SC('One', 'Artifact'), SC('Bolt', 'Instant', 'Draw a card.')]);
  cast(t5, mk(t5, 0, 'hand', SC('Primal Surge', 'Sorcery', "Exile the top card of your library. If it's a permanent card, you may put it onto the battlefield. If you do, repeat this process.", { cost: '{8}{G}{G}' })));
  check('Primal Surge cast', has(bf(t5, 0), p1));
}

section('real path: abilities and triggers');
{
  const t = base();
  const tas = mk(t, 0, 'battlefield', SC('Tasigur, the Golden Fang', 'Legendary Creature — Human Shaman', "{2}{G/U}{G/U}: Mill two cards, then return a nonland card of an opponent's choice from your graveyard to your hand.", { p: '4', t: '5' }));
  const g = mk(t, 0, 'graveyard', SC('Old', 'Instant'));
  const asked = activate(t, tas, /Mill two/, { ':pick': g.instanceId });
  check('Tasigur activated: the opponent chooses', has(t.P(0).deck.hand, g) && asked.some(d => d.playerId === t.P(1).playerId));
  const t2 = base(), geth = mk(t2, 0, 'battlefield', SC('Geth, Lord of the Vault', 'Legendary Creature — Zombie', "{X}{B}: Put target artifact or creature card with mana value X from an opponent's graveyard onto the battlefield tapped under your control. Then that player mills X cards.", { p: '5', t: '5' }));
  const big = mk(t2, 1, 'graveyard', SC('Big', 'Creature — Bear', '', { p: '3', t: '3', cmc: 3 })); mk(t2, 1, 'graveyard', SC('Small', 'Creature — Bear', '', { p: '1', t: '1', cmc: 1 }));
  const a2 = activate(t2, geth, /mana value X/, { X: 3, 'grave0': big.instanceId });
  check('Geth activated: the card with mana value X', has(bf(t2, 0), big), JSON.stringify(a2.map(d => d.key)));
  const t3 = base(), dead = mk(t3, 0, 'battlefield', SC('Arena Rector', 'Creature — Human Cleric', 'When this creature dies, you may exile it. If you do, search your library for a planeswalker card, put it onto the battlefield, then shuffle.', { p: '1', t: '2' }));
  const walker = mk(t3, 0, 'library', SC('Walker', 'Legendary Planeswalker — Test', '+1: Draw a card.'));
  t3.game.cardDefinitions[walker.definitionId].loyalty = 3;
  t3.edit({ kind: 'move', instanceId: dead.instanceId, to: 'graveyard' });
  const a3 = drive(t3, { ':walker': walker.instanceId });
  check('Arena Rector dies: exiled, walker enters', has(t3.P(0).deck.exile, dead) && has(bf(t3, 0), walker) && bf(t3, 0).find(x => x.instanceId === walker.instanceId)?.counters?.loyalty === 3, JSON.stringify(a3.map(d => [d.kind, d.key])));
  const t4 = base(), kit = mk(t4, 0, 'battlefield', SC('Agent\'s Toolkit', 'Artifact — Clue', 'Whenever a creature you control enters, you may move a counter from this artifact onto that creature.'));
  kit.counters = { flying: 1 };
  const fresh = mk(t4, 0, 'hand', SC('New', 'Creature — Bear', '', { p: '2', t: '2' }));
  t4.edit({ kind: 'move', instanceId: fresh.instanceId, to: 'battlefield' });
  const a4 = drive(t4, { ':kind': 'flying' });
  check('Agent\'s Toolkit on a creature entering', bf(t4, 0).find(x => x.instanceId === fresh.instanceId)?.counters?.flying === 1 && !kit.counters.flying, JSON.stringify(a4.map(d => [d.kind, d.key])));
  const t5 = base(), lena = mk(t5, 0, 'battlefield', SC('Lena, Selfless Champion', 'Legendary Creature — Human Knight', "Sacrifice Lena: Creatures you control with power less than Lena's power gain indestructible until end of turn.", { p: '3', t: '3' }));
  const small = creature(t5, 0, 'Small', 1, 1);
  activate(t5, lena, /indestructible/);
  const sm = bf(t5, 0).find(x => x.instanceId === small.instanceId);
  check('Lena sacrificed: her power is remembered', cardHasKeyword(sm, definitionFor(t5.game, sm), 'Indestructible', t5.game));
}

section('other lines of these cards really work');
{
  const t = base();
  const kit = mk(t, 0, 'hand', SC('Agent\'s Toolkit', 'Artifact — Clue', 'This artifact enters with a +1/+1 counter, a flying counter, a deathtouch counter, and a shield counter on it.', { cost: '{1}{G}{U}' }));
  cast(t, kit);
  const k = bf(t, 0).find(x => x.instanceId === kit.instanceId);
  check('the Toolkit enters with its four counters', ['+1/+1', 'flying', 'deathtouch', 'shield'].every(c => k?.counters?.[c] === 1), JSON.stringify(k?.counters));
}

section('audit');
for (const [n, type, text] of [
  ['Desecration Demon', 'Creature — Demon', 'Flying\nAt the beginning of each combat, any opponent may sacrifice a creature of their choice. If a player does, tap this creature and put a +1/+1 counter on it.'],
  ['Smokestack', 'Artifact', "At the beginning of your upkeep, you may put a soot counter on this artifact.\nAt the beginning of each player's upkeep, that player sacrifices a permanent of their choice for each soot counter on this artifact."],
]) check(`automatic: ${n}`, auto(n, type, text).fullyAutomated, JSON.stringify(auto(n, type, text).unsupported));

done();
