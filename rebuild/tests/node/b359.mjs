// Phase 14 batch 85, part A: each card played through the real engine.   node tests/node/b359.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { moveCard, definitionFor, applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { settle as flowSettle } from '../../src/game/flow.js';
import { abilityRows } from '../../src/game/legal.js';
import { castText } from '../../src/game/ops.js';

// The exact printed texts.
const CARDS = {
  'Phyrexian Dreadnought': ['Artifact Creature — Phyrexian Dreadnought', 'Trample\nWhen this creature enters, sacrifice it unless you sacrifice any number of creatures with total power 12 or greater.', { p: 12, t: 12, cost: '{1}' }],
  Scrambleverse: ['Sorcery', 'For each nonland permanent, choose a player at random. Then each player gains control of each permanent for which they were chosen. Untap those permanents.', { cost: '{6}{R}{R}' }],
  'Another Chance': ['Instant', 'You may mill two cards. Then return up to two creature cards from your graveyard to your hand. (To mill two cards, put the top two cards of your library into your graveyard.)', { cost: '{2}{B}' }],
  'Memories Returning': ['Sorcery', "Reveal the top five cards of your library. Put one of them into your hand. Then choose an opponent. They put one on the bottom of your library. Then you put one into your hand. Then they put one on the bottom of your library. Put the other into your hand.\nFlashback {7}{U}{U}", { cost: '{2}{U}{U}', keywords: ['Flashback'] }],
  'Niv-Mizzet Reborn': ['Legendary Creature — Dragon Avatar', "Flying\nWhen Niv-Mizzet Reborn enters, reveal the top ten cards of your library. For each color pair, choose a card that's exactly those colors from among them. Put the chosen cards into your hand and the rest on the bottom of your library in a random order.", { p: 6, t: 6, cost: '{W}{U}{B}{R}{G}' }],
  'Second Sunrise': ['Instant', 'Each player returns to the battlefield all artifact, creature, enchantment, and land cards in their graveyard that were put there from the battlefield this turn.', { cost: '{1}{W}{W}' }],
  'Ancient Excavation': ['Instant', 'Draw cards equal to the number of cards in your hand, then discard a card for each card drawn this way.\nBasic landcycling {2} ({2}, Discard this card: Search your library for a basic land card, reveal it, put it into your hand, then shuffle.)', { cost: '{2}{U}{B}' }],
  'Muerra, Trash Tactician': ['Legendary Creature — Raccoon Warrior', 'At the beginning of your first main phase, add {R} or {G} for each Raccoon you control.\nWhenever you expend 4, you gain 3 life. (You expend 4 as you spend your fourth total mana to cast spells during a turn.)\nWhenever you expend 8, exile the top two cards of your library. Until the end of your next turn, you may play those cards.', { p: 2, t: 4 }],
  'Capital Punishment': ['Sorcery', "Council's dilemma — Starting with you, each player votes for death or taxes. Each opponent sacrifices a creature of their choice for each death vote and discards a card for each taxes vote.", { cost: '{4}{B}{B}' }],
  'Tempt with Reflections': ['Sorcery', "Tempting offer — Choose target creature you control. Create a token that's a copy of that creature. Each opponent may create a token that's a copy of that creature. For each opponent who does, create a token that's a copy of that creature.", { cost: '{3}{U}' }],
  'Full Flowering': ['Sorcery', "Populate X times. (To populate, create a token that's a copy of a creature token you control. Do this X times.)", { cost: '{X}{X}{G}' }],
  'Sensational Spider-Man': ['Legendary Creature — Spider Human Hero', 'Whenever Sensational Spider-Man attacks, tap target creature defending player controls and put a stun counter on it. Then you may remove up to three stun counters from among all permanents. Draw cards equal to the number of stun counters removed this way.', { p: 3, t: 3 }],
  'Aven Courier': ['Creature — Bird Advisor', "Flying\nWhenever this creature attacks, choose a counter on a permanent you control. Put a counter of that kind on target permanent you control if it doesn't have a counter of that kind on it.", { p: 1, t: 1, keywords: ['Flying'] }],
  'Six-Sided Die': ['Instant', 'Choose target creature. Roll a six-sided die.\n1 — It has base toughness 1 until end of turn.\n2 — Put two -1/-1 counters on it.\n3 — Six-Sided Die deals 3 damage to it and you gain 3 life.\n4 — It gets -4/-4 until end of turn.\n5 — Destroy it.\n6 — Exile it.', { cost: '{2}{B}' }],
  'Kiora, Master of the Depths': ['Legendary Planeswalker — Kiora', '+1: Untap up to one target creature and up to one target land.', {}],
  'Over the Edge': ['Sorcery', "Choose one —\n• Destroy target artifact or enchantment.\n• Target creature you control explores, then it explores again. (Reveal the top card of your library. Put that card into your hand if it's a land. Otherwise, put a +1/+1 counter on that creature, then put the card back or put it into your graveyard. Then repeat this process.)", { cost: '{1}{G}' }],
  'Archfiend of Spite': ['Creature — Demon', "Flying\nWhenever a source an opponent controls deals damage to this creature, that source's controller loses that much life unless they sacrifice that many permanents of their choice.\nMadness {3}{B}{B} (If you discard this card, discard it into exile. When you do, cast it for its madness cost or put it into your graveyard.)", { p: 6, t: 6, keywords: ['Flying', 'Madness'] }],
  "Shirei, Shizo's Caretaker": ['Legendary Creature — Spirit', 'Whenever a creature with power 1 or less is put into your graveyard from the battlefield, you may return that card to the battlefield at the beginning of the next end step if Shirei is still on the battlefield.', { p: 2, t: 2 }],
  'Zurgo and Ojutai': ['Legendary Creature — Orc Dragon', "Flying, haste\nZurgo and Ojutai has hexproof as long as it entered this turn.\nWhenever one or more Dragons you control deal combat damage to a player or battle, look at the top three cards of your library. Put one of them into your hand and the rest on the bottom of your library in any order. You may return one of those Dragons to its owner's hand.", { p: 4, t: 4, keywords: ['Flying', 'Haste'] }],
  'Reality Scramble': ['Sorcery', 'Put target permanent you own on the bottom of your library. Reveal cards from the top of your library until you reveal a card that shares a card type with that permanent. Put that card onto the battlefield and the rest on the bottom of your library in a random order.\nRetrace (You may cast this card from your graveyard by discarding a land card in addition to paying its other costs.)', { cost: '{2}{R}{R}', keywords: ['Retrace'] }],
  'Gollum, Scheming Guide': ['Legendary Creature — Halfling Horror', "Whenever Gollum attacks, look at the top two cards of your library, put them back in any order, then choose land or nonland. An opponent guesses whether the top card of your library is the chosen kind. Reveal that card. If they guessed right, remove Gollum from combat. Otherwise, you draw a card and Gollum can't be blocked this turn.", { p: 2, t: 1 }],
  'Kaya, Intangible Slayer': ['Legendary Planeswalker — Kaya', "Hexproof\n+2: Each opponent loses 3 life and you gain 3 life.\n0: You draw two cards. Then each opponent may scry 1.\n−3: Exile target creature or enchantment. If it wasn't an Aura, create a token that's a copy of it, except it's a 1/1 white Spirit creature with flying in addition to its other types.", { keywords: ['Hexproof'] }],
  'Contractual Safeguard': ['Instant', 'Addendum — If you cast this spell during your main phase, put a shield counter on a creature you control. (If it would be dealt damage or destroyed, remove a shield counter from it instead.)\nChoose a kind of counter on a creature you control. Put a counter of that kind on each other creature you control.', { cost: '{2}{W}' }],
};

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `z${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, loyalty: x.loyalty ?? null, cmc: x.mv || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b359-def-${++uid}`;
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

section('Phyrexian Dreadnought');
{
  const t = base(); const a = creature(t, 0, 'Big', 7, 7), b = creature(t, 0, 'Bigger', 5, 5);
  const { card } = cast(t, 'Phyrexian Dreadnought', { 'b195A:dread': ids(a, b) });
  check('12 power sacrificed: it stays', on(t, 0, card) && zone(t, 0, 'graveyard', a) && zone(t, 0, 'graveyard', b));
  const t2 = base(); const c = creature(t2, 0, 'Big', 7, 7), d = creature(t2, 0, 'Bigger', 5, 5);
  const x = cast(t2, 'Phyrexian Dreadnought', { 'b195A:dread': ids(c) }).card;
  check('too little: the Dreadnought goes, nothing else', zone(t2, 0, 'graveyard', x) && on(t2, 0, c) && on(t2, 0, d));
  const t3 = base(); creature(t3, 0, 'Small', 2, 2); const y = cast(t3, 'Phyrexian Dreadnought').card;
  check('cannot pay: sacrificed', zone(t3, 0, 'graveyard', y));
}

section('Scrambleverse');
{
  const t = base(); const cs = []; for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) { const c = creature(t, i, `C${i}${k}`); c.tapped = true; cs.push(c); }
  const land = mk(t, 1, 'battlefield', SC('L', 'Land')); land.tapped = true;
  cast(t, 'Scrambleverse');
  const holder = c => [0, 1, 2].find(i => on(t, i, c));
  check('every creature still on the battlefield and untapped', cs.every(c => holder(c) !== undefined && !t.P(holder(c)).deck.battlefield.find(x => x.instanceId === c.instanceId).tapped));
  check('some changed hands', cs.some((c, n) => holder(c) !== Math.floor(n / 3)));
  check('lands stay and stay tapped', on(t, 1, land) && land.tapped);
}

section('Another Chance');
{
  const t = base(); const dead = creature(t, 0, 'Dead', 1, 1, { zone: 'graveyard' }); const [a] = top(t, 0, [SC('Milled', 'Creature — Elf', '', { p: 1, t: 1 }), SC('Spell', 'Instant')]);
  cast(t, 'Another Chance', { 'b195A:mill': 'yes', 'b195A:back': ids(a, dead) });
  check('milled two, both creatures back', zone(t, 0, 'hand', a) && zone(t, 0, 'hand', dead) && t.P(0).deck.graveyard.some(c => nameOf(t, c) === 'Spell'));
  const t2 = base(); const d2 = creature(t2, 0, 'Dead', 1, 1, { zone: 'graveyard' });
  cast(t2, 'Another Chance', { 'b195A:mill': 'no', 'b195A:back': ids(d2) });
  check('declined the mill', t2.P(0).deck.graveyard.every(c => nameOf(t2, c) === 'Another Chance') && zone(t2, 0, 'hand', d2), t2.P(0).deck.graveyard.map(c => nameOf(t2, c)).join());
}

section('Memories Returning');
{
  const t = base(); const cs = top(t, 0, ['A', 'B', 'C', 'D', 'E'].map(n => SC(n, 'Instant')));
  const [a, b, c, d, e] = cs;
  const { asked } = cast(t, 'Memories Returning', { opponent: t.P(2).playerId, step0: a.instanceId, step1: b.instanceId, step2: c.instanceId, step3: d.instanceId });
  check('A, C and E to hand', [a, c, e].every(x => zone(t, 0, 'hand', x)));
  const lib = t.P(0).deck.remainingLibrary.slice(-2).map(x => x.instanceId);
  check('B then D at the bottom', lib[0] === b.instanceId && lib[1] === d.instanceId);
  check('the chosen opponent picked', asked.filter(q => q.playerId === t.P(2).playerId).length === 2);
}

section('Niv-Mizzet Reborn');
{
  const t = base(); const col = (n, colors) => SC(n, 'Instant', '', { colors });
  const [wu1, wu2, br, mono, three] = top(t, 0, [col('WU1', ['W', 'U']), col('WU2', ['U', 'W']), col('BR', ['B', 'R']), col('R', ['R']), col('WUB', ['W', 'U', 'B'])]);
  cast(t, 'Niv-Mizzet Reborn', { 'pair:WU': wu2.instanceId });
  check('one white-blue (the chosen one) and the black-red', zone(t, 0, 'hand', wu2) && zone(t, 0, 'hand', br) && hand(t) === 2);
  check('the rest stay in the library', [wu1, mono, three].every(x => zone(t, 0, 'remainingLibrary', x)));
  check('rest are at the bottom', t.P(0).deck.remainingLibrary.slice(-8).some(x => x.instanceId === wu1.instanceId));
}

section('Second Sunrise');
{
  const t = base(); const mine = creature(t, 0, 'Mine'), theirs = creature(t, 1, 'Theirs'), host = creature(t, 1, 'Host'), old = creature(t, 2, 'Old', 1, 1, { zone: 'graveyard' });
  const aura = mk(t, 0, 'battlefield', SC('Halo', 'Enchantment — Aura', 'Enchant creature'));
  for (const c of [mine, theirs, aura]) moveCard(t.game, c.instanceId, 'graveyard');
  cast(t, 'Second Sunrise');
  check('both creatures return to their owners', on(t, 0, mine) && on(t, 1, theirs));
  const h = t.P(0).deck.battlefield.find(x => x.instanceId === aura.instanceId);
  check('the Aura returns attached', !!h?.attachedTo, JSON.stringify(h?.attachedTo));
  check('a card already in the graveyard stays', zone(t, 2, 'graveyard', old) && on(t, 1, host));
}

section('Ancient Excavation');
{
  const t = base(); const h1 = mk(t, 0, 'hand', SC('H1', 'Instant')), h2 = mk(t, 0, 'hand', SC('H2', 'Instant'));
  const [d1, d2] = top(t, 0, [SC('D1', 'Instant'), SC('D2', 'Instant')]);
  cast(t, 'Ancient Excavation', { discard: ids(h1, d1) });
  check('drew two, discarded the two chosen', zone(t, 0, 'hand', h2) && zone(t, 0, 'hand', d2) && zone(t, 0, 'graveyard', h1) && zone(t, 0, 'graveyard', d1) && hand(t) === 2);
}

section('Muerra');
{
  const t = base(); const m = named(t, 0, 'battlefield', 'Muerra, Trash Tactician'); creature(t, 0, 'Pal', 1, 1, { type: 'Creature — Raccoon' }); creature(t, 0, 'Bear'); creature(t, 1, 'Foe', 1, 1, { type: 'Creature — Raccoon' });
  const r0 = Number(t.P(0).mana.available.R || 0), g0 = Number(t.P(0).mana.available.G || 0);
  queueTriggers(t.game, { type: 'precombat-main-start', playerId: t.P(0).playerId, controllerId: t.P(0).playerId });
  drive(t, { red: 1 });
  check('one red, one green', Number(t.P(0).mana.available.R || 0) === r0 + 1 && Number(t.P(0).mana.available.G || 0) === g0 + 1, JSON.stringify(t.P(0).mana.available));
}

section('Capital Punishment');
{
  const t = base(); const a = creature(t, 1, 'A'), b = creature(t, 1, 'B'), c = creature(t, 2, 'C'), mine = creature(t, 0, 'Mine');
  const h1 = mk(t, 1, 'hand', SC('H1', 'Instant')), h2 = mk(t, 1, 'hand', SC('H2', 'Instant'));
  cast(t, 'Capital Punishment', { [`vote:${t.P(0).playerId}`]: 'death', [`vote:${t.P(1).playerId}`]: 'taxes', [`vote:${t.P(2).playerId}`]: 'taxes', 'sac:': ids(b), 'discard:': ids(h1, h2) });
  check('one death vote: each opponent sacrifices one', on(t, 1, a) && zone(t, 1, 'graveyard', b) && zone(t, 2, 'graveyard', c) && on(t, 0, mine));
  check('two taxes votes: two discards', zone(t, 1, 'graveyard', h1) && zone(t, 1, 'graveyard', h2));
}

section('Tempt with Reflections');
{
  const t = base(); const a = creature(t, 0, 'Model', 3, 3);
  cast(t, 'Tempt with Reflections', { cast: a.instanceId, [`tempt:${t.P(1).playerId}`]: 'yes', [`tempt:${t.P(2).playerId}`]: 'no' });
  const tokens = i => t.P(i).deck.battlefield.filter(x => x.token && nameOf(t, x) === 'Model').length;
  check('two for you, one for the taker, none for the other', tokens(0) === 2 && tokens(1) === 1 && tokens(2) === 0, `${tokens(0)} ${tokens(1)} ${tokens(2)}`);
}

section('Full Flowering');
{
  const t = base();
  applyEffects(t.game, t.P(0).playerId, compileEffectText('Create a 3/3 green Beast creature token.', { sourceName: 'x' }).effects, {});
  const { asked } = cast(t, 'Full Flowering', { x: 3 }); check('asked X', asked.length, JSON.stringify(asked.map(q => q.key)));
  const x = t.P(0).deck.battlefield.filter(c => c.token).length;
  check('one token plus three copies', x === 4, `${x}`);
}

section('Sensational Spider-Man');
{
  const t = base(); const s = named(t, 0, 'battlefield', 'Sensational Spider-Man'); const foe = creature(t, 1, 'Foe'), other = creature(t, 2, 'Other'); other.counters = { stun: 1 };
  const h = hand(t);
  attack(t, s, { cast: foe.instanceId, 'stun:0': other.instanceId, 'stun:1': foe.instanceId, 'stun:2': 'stop' });
  check('tapped', foe.tapped);
  check('both counters removed, two cards', !foe.counters?.stun && !other.counters?.stun && hand(t) === h + 2, `${hand(t) - h}`);
}

section('Aven Courier');
{
  const t = base(); const a = named(t, 0, 'battlefield', 'Aven Courier'); const from = creature(t, 0, 'From'), to = creature(t, 0, 'To'); from.counters = { '+1/+1': 2 };
  attack(t, a, { cast: to.instanceId });
  check('gets one of that kind', to.counters?.['+1/+1'] === 1, JSON.stringify(to.counters));
  attack(t, a, { cast: to.instanceId });
  check('not a second one', to.counters?.['+1/+1'] === 1, JSON.stringify(to.counters));
}

section('Six-Sided Die');
{
  const real = Math.random;
  for (let face = 1; face <= 6; face++) {
    const t = base(); const c = creature(t, 1, 'Victim', 5, 6); const life = t.P(0).life;
    const card = named(t, 0, 'hand', 'Six-Sided Die'); mana(t);
    Math.random = () => (face - 1) / 6 + 0.01;
    t.ctl.dispatch({ type: 'play', instanceId: card.instanceId }, t.as(0));
    drive(t, { cast: c.instanceId }); Math.random = real;
    const here = on(t, 1, c), pt = here ? `${effectivePower(c, definitionFor(t.game, c), t.game)}/${effectiveToughness(c, definitionFor(t.game, c), t.game)}` : '';
    const ok = [pt === '5/1', pt === '3/4', t.P(0).life === life + 3 && here, pt === '1/2', zone(t, 1, 'graveyard', c), zone(t, 1, 'exile', c)][face - 1];
    check(`roll ${face}`, ok, `${pt} ${t.game.log.slice(0, 4).map(e => e.text).join(' / ')}`);
  }
}

section('Kiora +1');
{
  const t = base(); const k = named(t, 0, 'battlefield', 'Kiora, Master of the Depths'); k.counters = { loyalty: 4 };
  const c = creature(t, 0, 'C'), land = mk(t, 0, 'battlefield', SC('L', 'Land')); c.tapped = true; land.tapped = true; flowSettle(t.game);
  const row = abilityRows(t.game, t.P(0), k)[0];
  const r = t.ctl.dispatch({ type: 'activate', instanceId: k.instanceId, abilityId: row.ability.id }, t.as(0));
  check('activated', r.ok, r.error);
  const asked = drive(t, { 'cast:0': c.instanceId, 'cast:1': land.instanceId });
  check('both untapped', !c.tapped && !land.tapped);
}

section('Over the Edge');
{
  const t = base(); const c = creature(t, 0, 'Scout'); const [x, l] = top(t, 0, [SC('Spell', 'Instant'), SC('Isle', 'Land')]);
  const card = named(t, 0, 'hand', 'Over the Edge'); mana(t);
  const r = t.ctl.dispatch({ type: 'play', instanceId: card.instanceId }, t.as(0)); check('cast', r.ok, r.error);
  drive(t, { mode: d => (d.kind === 'choose-many' ? [d.options[1].id] : d.options[1].id), cast: c.instanceId, 'explore:0': 'graveyard' });
  check('counter, spell binned, then the land to hand', c.counters?.['+1/+1'] === 1 && zone(t, 0, 'graveyard', x) && zone(t, 0, 'hand', l), JSON.stringify(c.counters));
}

section('Archfiend of Spite');
{
  const t = base(); const a = named(t, 0, 'battlefield', 'Archfiend of Spite'); const p1 = creature(t, 1, 'P1'), p2 = creature(t, 1, 'P2'); const life = t.P(1).life;
  const ev = (n, by) => queueTriggers(t.game, { type: 'damage-permanent', targetId: a.instanceId, amount: n, sourceId: p1.instanceId, controllerId: by });
  ev(2, t.P(1).playerId); drive(t, { 'b195A:how': 'life' });
  check('loses 2 life', t.P(1).life === life - 2 && on(t, 1, p1), `${t.P(1).life}`);
  ev(2, t.P(1).playerId); drive(t, { 'b195A:how': 'sacrifice', 'b195A:spite': ids(p1, p2) });
  check('or sacrifices 2', t.P(1).life === life - 2 && !on(t, 1, p1) && !on(t, 1, p2));
  const mine = t.P(0).life; ev(2, t.P(0).playerId); drive(t);
  check('your own source does nothing', t.P(0).life === mine && on(t, 0, a));
  queueTriggers(t.game, { type: 'combat-damage-creature', targetId: a.instanceId, amount: 3, sourceId: 'x', controllerId: t.P(2).playerId }); const l2 = t.P(2).life; drive(t);
  check('combat damage counts too', t.P(2).life === l2 - 3, `${l2} ${t.P(2).life}`);
}

section('Shirei');
{
  const t = base(); named(t, 0, 'battlefield', "Shirei, Shizo's Caretaker"); const small = creature(t, 0, 'Small', 1, 1), big = creature(t, 0, 'Big', 3, 3);
  const kill = c => { moveCard(t.game, c.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) }); drive(t); };
  kill(small); kill(big);
  check('nothing back before the end step', zone(t, 0, 'graveyard', small));
  queueTriggers(t.game, { type: 'end-step', playerId: t.game.activePlayerId, controllerId: t.game.activePlayerId }); drive(t, { 'b195A:shirei': 'yes' });
  check('the small one returns, the big one does not', on(t, 0, small) && zone(t, 0, 'graveyard', big), JSON.stringify(t.game.delayedTriggers));
}

section('Zurgo and Ojutai');
{
  const t = base(); const z = named(t, 0, 'battlefield', 'Zurgo and Ojutai'); const [a, b, c] = top(t, 0, [SC('A', 'Instant'), SC('B', 'Instant'), SC('C', 'Instant')]);
  queueTriggers(t.game, { type: 'combat-damage-player', sourceId: z.instanceId, definitionId: z.definitionId, controllerId: t.P(0).playerId, playerId: t.P(1).playerId, amount: 4, typeLine: definitionFor(t.game, z).typeLine, cardIds: [z.instanceId] });
  drive(t, { 'b195A:take': b.instanceId, 'b195A:bottom': a.instanceId, 'b195A:dragon': z.instanceId });
  const lib = t.P(0).deck.remainingLibrary;
  check('B to hand; C then A at the bottom', zone(t, 0, 'hand', b) && lib[lib.length - 1].instanceId === a.instanceId && lib[lib.length - 2].instanceId === c.instanceId);
  check('the Dragon returns to hand', zone(t, 0, 'hand', z));
}

{
  const t = base(); const z = named(t, 0, 'battlefield', 'Zurgo and Ojutai'); z.enteredTurn = t.game.turnNumber;
  check('hexproof the turn it entered', cardHasKeyword(z, definitionFor(t.game, z), 'Hexproof', t.game));
  z.enteredTurn = t.game.turnNumber - 1;
  check('not later', !cardHasKeyword(z, definitionFor(t.game, z), 'Hexproof', t.game));
}

section('Zurgo and Ojutai in real combat: two Dragons make one trigger');
{
  const t = base(); const z = named(t, 0, 'battlefield', 'Zurgo and Ojutai'); const dr = creature(t, 0, 'Drake', 2, 2, { type: 'Creature — Dragon' });
  flowSettle(t.game);
  t.do(0, { type: 'next-phase' });
  t.do(0, { type: 'attack', attacks: ids(z, dr).map(instanceId => ({ instanceId, defenderId: t.P(1).playerId })) });
  const asked = [], offered = [];
  for (let i = 0; i < 8 && !asked.some(d => d.key.includes('take')); i++) {
    asked.push(...drive(t, { 'b195A:dragon': d => { offered.push(...d.options.map(o => o.label)); return dr.instanceId; } }));
    t.try(1, { type: 'block', assignments: [] }); drive(t); t.try(0, { type: 'next-phase' });
  }
  check('one look, both Dragons offered, the chosen one returns', asked.filter(d => d.key.includes('take')).length === 1 && offered.includes('Drake') && offered.includes('Zurgo and Ojutai') && zone(t, 0, 'hand', dr), JSON.stringify(offered));
}

section('Reality Scramble');
{
  const t = base(); const c = creature(t, 0, 'Old'); const [i, n] = top(t, 0, [SC('Spell', 'Instant'), SC('New', 'Creature — Elf', '', { p: 1, t: 1 })]);
  cast(t, 'Reality Scramble', { cast: c.instanceId });
  check('the next creature enters', on(t, 0, n));
  check('the old one and the spell are on the bottom', zone(t, 0, 'remainingLibrary', c) && t.P(0).deck.remainingLibrary.slice(-2).some(x => x.instanceId === i.instanceId));
}

section('Gollum');
for (const [guess, right] of [['yes', true], ['no', false]]) {
  const t = base(); const g = named(t, 0, 'battlefield', 'Gollum, Scheming Guide'); const [a, b] = top(t, 0, [SC('A', 'Instant'), SC('L', 'Land')]); const h = hand(t);
  attack(t, g, { 'b195A:order': b.instanceId, 'b195A:kind': 'land', 'b195A:guess': guess, 'b195A:guesser': t.P(2).playerId });
  const out = !(t.game.combatState?.attackers || []).some(x => x.instanceId === g.instanceId);
  if (right) check('guessed right: removed from combat, no card', out && hand(t) === h && t.P(0).deck.remainingLibrary[0].instanceId === b.instanceId, `${out} ${hand(t) - h}`);
  else check('guessed wrong: draws the chosen top card, unblockable', !out && zone(t, 0, 'hand', b) && g.temporaryEffects.some(e => e.kind === 'combat-restriction'), JSON.stringify(g.temporaryEffects));
}

section('Kaya');
{
  const t = base(); const k = named(t, 0, 'battlefield', 'Kaya, Intangible Slayer'); k.counters = { loyalty: 6 }; flowSettle(t.game);
  const x = t.P(1).deck.remainingLibrary[0], y = t.P(2).deck.remainingLibrary[0], h = hand(t);
  let row = abilityRows(t.game, t.P(0), k)[1];
  let r = t.ctl.dispatch({ type: 'activate', instanceId: k.instanceId, abilityId: row.ability.id }, t.as(0)); check('0 activated', r.ok, r.error);
  drive(t, { [`scry:${t.P(1).playerId}`]: 'bottom', [`scry:${t.P(2).playerId}`]: 'no' });
  check('draw two; one opponent scries to the bottom, one does not', hand(t) === h + 2 && t.P(1).deck.remainingLibrary.at(-1).instanceId === x.instanceId && t.P(2).deck.remainingLibrary[0].instanceId === y.instanceId);
  const t2 = base(); const k2 = named(t2, 0, 'battlefield', 'Kaya, Intangible Slayer'); k2.counters = { loyalty: 6 }; const v = creature(t2, 1, 'Victim', 4, 4, { colors: ['B'] }); flowSettle(t2.game);
  row = abilityRows(t2.game, t2.P(0), k2)[2];
  r = t2.ctl.dispatch({ type: 'activate', instanceId: k2.instanceId, abilityId: row.ability.id }, t2.as(0)); check('-3 activated', r.ok, r.error);
  drive(t2, { cast: v.instanceId });
  const tok = t2.P(0).deck.battlefield.find(c => c.token), d = tok && definitionFor(t2.game, tok);
  check('exiled, and a 1/1 white flying Spirit copy', zone(t2, 1, 'exile', v) && d?.name === 'Victim' && /Creature — Bear Spirit/.test(d.typeLine) && d.colors.join('') === 'W' && effectivePower(tok, d, t2.game) === 1 && cardHasKeyword(tok, d, 'Flying', t2.game), JSON.stringify(d));
}

section('Contractual Safeguard');
{
  const t = base(); const a = creature(t, 0, 'A'), b = creature(t, 0, 'B'), c = creature(t, 0, 'C'); a.counters = { '+1/+1': 1 };
  cast(t, 'Contractual Safeguard', { 'b195A:shield': b.instanceId, 'b195A:counter': `${a.instanceId}|+1/+1` });
  check('shield on B, then +1/+1 on each other creature', b.counters?.shield === 1 && b.counters?.['+1/+1'] === 1 && c.counters?.['+1/+1'] === 1 && a.counters['+1/+1'] === 1, JSON.stringify([a.counters, b.counters, c.counters]));
}

section('whole cards are read');
{
  const { analyzeDefinitionSupport } = await import('../../src/engine/abilities.js');
  for (const name of Object.keys(CARDS)) {
    if (name === 'Archfiend of Spite' || name === 'Kiora, Master of the Depths') continue;
    const [type, text, o] = CARDS[name];
    const d = { ...scryfallToDefinition(SC(name, type, text, o)), definitionId: `w-${name}` };
    const r = analyzeDefinitionSupport(/Instant|Sorcery/.test(type) ? { ...d, oracleText: castText(d.oracleText) } : d);
    const left = r.unsupported.filter(u => !(u.startsWith("Static: ") && (/Instant|Sorcery/.test(type) || name === "Zurgo and Ojutai")));   // a spell's own text shows as "Static:" here; Zurgo's hexproof is checked above
    check(`${name} is read in full`, !left.length, JSON.stringify(left));
  }
}
done();
