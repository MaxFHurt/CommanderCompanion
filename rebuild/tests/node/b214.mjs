// Phase 14 batch 147 (agent C): keyword/trigger leftovers read exactly (effects-b147C.js).   node tests/node/b214.mjs
// Each wording is played through the real engine (applyEffects / collectTriggers / triggerBindings) with a negative case.

import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard, interveningIfFails } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { castModes } from '../../src/game/casting.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { effectivePower, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b114-def-${++uid}`;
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
const top = (t, i, cards) => { const lib = t.P(i).deck.remainingLibrary; for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); } };
const hand = t => t.P(0).deck.hand.length;

import { triggerBindings } from '../../src/game/ops.js';
const auto = (name, type, text, x = {}) => analyzeDefinitionSupport(scryfallToDefinition(SC(name, type, text, x))).fullyAutomated;
const life = (t, i) => t.P(i).life;
const bf = (t, i) => t.P(i).deck.battlefield;
const gy = (t, i) => t.P(i).deck.graveyard;
const lib = (t, i) => t.P(i).deck.remainingLibrary;

section('Zhang Liao: "that opponent discards a card" — the damaged opponent chooses and discards');
{
  const txt = 'Whenever Zhang Liao deals damage to an opponent, that opponent discards a card.';
  check('Zhang Liao is fully automatic', auto('Zhang Liao, Hero of Hefei', 'Legendary Creature — Human Soldier', txt, { p: 4, t: 4 }));
  const t = base(); const zl = mk(t, 0, 'battlefield', SC('Zhang Liao, Hero of Hefei', 'Legendary Creature — Human Soldier', txt, { p: 4, t: 4 }));
  for (const c of t.P(1).deck.hand.splice(0)) { c.zone = 'library'; t.P(1).deck.remainingLibrary.push(c); }
  const a = mk(t, 1, 'hand', SC('Alpha', 'Sorcery')), b = mk(t, 1, 'hand', SC('Beta', 'Sorcery'));
  const ev = { type: 'damage-player', playerId: t.P(1).playerId, amount: 4, sourceId: zl.instanceId, controllerId: t.P(0).playerId, combat: true };
  const trg = collectTriggers(t.game, ev).filter(x => x.sourceId === zl.instanceId);
  check('triggers on damage to an opponent', trg.length === 1, JSON.stringify(trg));
  check('does not trigger on damage to its own controller', !collectTriggers(t.game, { ...ev, playerId: t.P(0).playerId }).some(x => x.sourceId === zl.instanceId));
  const r = comp('That opponent discards a card.');
  check('the discard is chosen by the discarding player (requirement bound to the event player)', r.requirements.length === 1 && r.requirements[0].kind === 'discard-cards' && r.requirements[0].playerBind === 'eventPlayer', JSON.stringify(r.requirements));
  const bind = triggerBindings(t.game, { sourceId: zl.instanceId, event: ev });
  check('"that opponent" is the damaged player', bind.eventPlayer === t.P(1).playerId);
  const h0 = t.P(0).deck.hand.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { ...bind, [r.requirements[0].bind]: [b.instanceId] });
  check('the opponent discarded the chosen card', t.P(1).deck.hand.length === 1 && gy(t, 1).some(c => c.instanceId === b.instanceId) && t.P(1).deck.hand[0].instanceId === a.instanceId);
  check('the controller discarded nothing', t.P(0).deck.hand.length === h0);
}

section('Junk Golem: sacrifice unless you remove a +1/+1 counter');
{
  const txt = 'This creature enters with three +1/+1 counters on it.\nAt the beginning of your upkeep, sacrifice this creature unless you remove a +1/+1 counter from it.\n{1}, Discard a card: Put a +1/+1 counter on this creature.';
  check('Junk Golem is fully automatic', auto('Junk Golem', 'Artifact Creature — Golem', txt, { p: 0, t: 0 }));
  const r = comp('Sacrifice this creature unless you remove a +1/+1 counter from it.');
  check('asks a yes/no', r.requirements.length === 1 && r.requirements[0].kind === 'yes-no');
  const bind = r.requirements[0].bind;
  const mkG = (t, n) => { const g = mk(t, 0, 'battlefield', SC('Junk Golem', 'Artifact Creature — Golem', '', { p: 0, t: 0 })); g.counters = n ? { '+1/+1': n } : {}; return g; };
  let t = base(), g = mkG(t, 3);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: g.instanceId, [bind]: true });
  check('yes: one counter removed, stays', bf(t, 0).includes(g) && g.counters['+1/+1'] === 2);
  t = base(); g = mkG(t, 3);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: g.instanceId, [bind]: false });
  check('no: sacrificed, counters untouched', !bf(t, 0).includes(g) && gy(t, 0).includes(g));
  t = base(); g = mkG(t, 0);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: g.instanceId, [bind]: true });
  check('yes but no counter left: sacrificed', !bf(t, 0).includes(g));
}

section('Rhystic Syphon: the TARGET player is asked to pay');
{
  check('Rhystic Syphon compiles (the real audit reads the whole card as automatic)', comp('Unless target player pays {3}, that player loses 5 life and you gain 5 life.').supported);
  const r = comp('Unless target player pays {3}, that player loses 5 life and you gain 5 life.');
  const q = r.requirements[0];
  check('one player target, payer is that target', r.requirements.length === 1 && q.kind === 'player' && r.effects[0].kind === 'unless-pays' && r.effects[0].payerBind === q.bind, JSON.stringify(r.effects[0]));
  let t = base(); const l0 = life(t, 0), l1 = life(t, 1);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [q.bind]: t.P(1).playerId });
  check('not paid: target loses 5, you gain 5', life(t, 1) === l1 - 5 && life(t, 0) === l0 + 5, `${life(t, 0)} ${life(t, 1)}`);
  t = base();
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [q.bind]: t.P(1).playerId, unlessPaid: true });
  check('paid: nothing happens', life(t, 1) === l1 && life(t, 0) === l0);
  const r2 = comp('Target player loses 3 life unless that player pays {2}.');
  check('"Target player … unless that player pays" asks the target too', r2.effects[0].kind === 'unless-pays' && r2.effects[0].payerBind === r2.requirements[0].bind, JSON.stringify(r2.effects[0]));
  check('a "you" body stays with the old reader', !comp('You draw a card unless that player pays {2}.').effects.some(e => e.payerBind === 'player0'));
}

section('Impromptu Raid: reveal the top card; a creature enters with haste and is sacrificed at the end step');
{
  const txt = '{2}{R/G}: Reveal the top card of your library. If it isn\'t a creature card, put it into your graveyard. Otherwise, put that card onto the battlefield. That creature gains haste. Sacrifice it at the beginning of the next end step.';
  check('Impromptu Raid is fully automatic', auto('Impromptu Raid', 'Enchantment', txt));
  const r = comp(txt.replace(/^[^:]*: /, ''));
  check('compiles to the raid effect', r.supported && r.effects.length === 1 && r.effects[0].kind === 'b147C-raid');
  let t = base(); top(t, 0, [SC('Grizzly', 'Creature — Bear', '', { p: 2, t: 2 })]);
  const l0 = lib(t, 0).length, g0 = gy(t, 0).length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  const bear = bf(t, 0).find(c => definitionOf(t, c)?.name === 'Grizzly');
  check('creature: onto the battlefield, library one smaller', !!bear && lib(t, 0).length === l0 - 1 && gy(t, 0).length === g0);
  check('it has haste', !!bear && hasKeyword(bear, t.game.cardDefinitions[bear.definitionId], 'haste', t.game));
  check('and a delayed sacrifice is waiting', (t.game.delayedTriggers || []).some(d => (d.effects || []).some(e => e.kind === 'sacrifice-ids' && (e.ids || []).includes(bear.instanceId))));
  t = base(); top(t, 0, [SC('Rock', 'Artifact', '')]);
  const l1 = lib(t, 0).length;
  const d0 = (t.game.delayedTriggers || []).length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('non-creature: into the graveyard, nothing sacrificed later', gy(t, 0).some(c => definitionOf(t, c)?.name === 'Rock') && lib(t, 0).length === l1 - 1 && (t.game.delayedTriggers || []).length === d0);
}
function definitionOf(t, c) { return t.game.cardDefinitions[c.definitionId]; }

section('Nulltread Gargantuan: put a creature you control on top of its owner\'s library');
{
  const txt = 'When this creature enters, put a creature you control on top of its owner\'s library.';
  check('Nulltread Gargantuan is fully automatic', auto('Nulltread Gargantuan', 'Creature — Elemental', 'Flash\nWhen this creature enters, put a creature you control on top of its owner\'s library.', { p: 5, t: 5 }));
  const r = comp("Put a creature you control on top of its owner's library.");
  check('a choice, not a target', r.requirements.length === 1 && r.requirements[0].kind === 'choose-permanent');
  const t = base(); const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })); const rock = mk(t, 0, 'battlefield', SC('Rock', 'Artifact'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: bear.instanceId });
  check('the creature is on top of the library', !bf(t, 0).includes(bear) && lib(t, 0)[0]?.instanceId === bear.instanceId);
  const t2 = base(); const rock2 = mk(t2, 0, 'battlefield', SC('Rock', 'Artifact'));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: rock2.instanceId });
  check('a non-creature choice moves nothing', bf(t2, 0).includes(rock2));
}

section('Wu Spy: look at the top two of target player\'s library, one goes to their graveyard');
{
  const r = comp("Look at the top two cards of target player's library. Put one of them into their graveyard.");
  const t = base(); top(t, 1, [SC('First', 'Sorcery'), SC('Second', 'Sorcery')]);
  const d = r.effects[0], q = r.requirements.find(x => x.kind === 'dig'), pq = r.requirements.find(x => x.kind === 'player');
  const second = lib(t, 1)[1].instanceId, g0 = gy(t, 1).length, g00 = gy(t, 0).length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [pq.bind]: t.P(1).playerId, [d.bind]: { groups: [[second]], rest: [] } });
  check('the chosen card is in THEIR graveyard, the other stays on top', gy(t, 1).length === g0 + 1 && gy(t, 1).some(c => c.instanceId === second) && gy(t, 0).length === g00 && definitionOf(t, lib(t, 1)[0])?.name === 'First');
}

section('Descendant of Masumaro: counters for your hand, then removed for the opponent\'s hand');
{
  const txt = 'At the beginning of your upkeep, put a +1/+1 counter on this creature for each card in your hand, then remove a +1/+1 counter from this creature for each card in target opponent\'s hand.';
  check('Descendant of Masumaro is fully automatic', auto('Descendant of Masumaro', 'Creature — Human Monk', txt, { p: 1, t: 1 }));
  const r = comp(txt.replace(/^At the beginning of your upkeep, p/, 'P'));
  const go = (mine, theirs, start = 0) => {
    const t = base(); for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
    for (let i = 0; i < mine; i++) mk(t, 0, 'hand', SC('M' + i, 'Sorcery')); for (let i = 0; i < theirs; i++) mk(t, 1, 'hand', SC('T' + i, 'Sorcery'));
    const g = mk(t, 0, 'battlefield', SC('Descendant', 'Creature — Human Monk', '', { p: 1, t: 1 })); if (start) g.counters = { '+1/+1': start };
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: g.instanceId, [r.requirements[0].bind]: t.P(1).playerId });
    return Number(g.counters?.['+1/+1'] || 0);
  };
  check('4 in my hand, 1 in theirs: +3', go(4, 1) === 3);
  check('1 in my hand, 3 in theirs: nothing left to remove beyond what it has (0)', go(1, 3) === 0);
  check('1 in my hand, 3 in theirs, 5 counters: 5+1-3 = 3', go(1, 3, 5) === 3);
}

section('Chrome Replicator: needs two nonland, nontoken permanents sharing a name');
{
  const txt = 'When this creature enters, if you control two or more nonland, nontoken permanents with the same name as one another, create a 4/4 colorless Construct artifact creature token.';
  check('Chrome Replicator is fully automatic', auto('Chrome Replicator', 'Artifact Creature — Construct', txt, { p: 3, t: 3 }));
  const r = comp(txt.replace(/^When this creature enters, i/, 'I'));
  const go = setup => { const t = base(); setup(t); const n0 = bf(t, 0).length; applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null }); return bf(t, 0).length - n0; };
  check('a pair of same-named artifacts: a token', go(t => { mk(t, 0, 'battlefield', SC('Myr', 'Artifact Creature — Myr', '', { p: 1, t: 1 })); mk(t, 0, 'battlefield', SC('Myr', 'Artifact Creature — Myr', '', { p: 1, t: 1 })); }) === 1);
  check('all different names: nothing', go(t => { mk(t, 0, 'battlefield', SC('Myr', 'Artifact Creature — Myr')); mk(t, 0, 'battlefield', SC('Rock', 'Artifact')); }) === 0);
  check('two same-named LANDS do not count', go(t => { mk(t, 0, 'battlefield', SC('Wastes', 'Land')); mk(t, 0, 'battlefield', SC('Wastes', 'Land')); }) === 0);
  check('an opponent\'s pair does not count', go(t => { mk(t, 1, 'battlefield', SC('Myr', 'Artifact Creature — Myr')); mk(t, 1, 'battlefield', SC('Myr', 'Artifact Creature — Myr')); }) === 0);
  { const t = base(); mk(t, 0, 'battlefield', SC('Myr', 'Artifact Creature — Myr', '', { p: 1, t: 1 })); check('as an intervening if the trigger is dropped when false', interveningIfFails(t.game, t.P(0).playerId, r.effects, {}) === true);
    const t2 = base(); mk(t2, 0, 'battlefield', SC('Myr', 'Artifact Creature — Myr', '', { p: 1, t: 1 })); mk(t2, 0, 'battlefield', SC('Myr', 'Artifact Creature — Myr', '', { p: 1, t: 1 })); check('and kept when true', interveningIfFails(t2.game, t2.P(0).playerId, r.effects, {}) === false); }
}

section('Rekindled Flame: returns from the graveyard only while an opponent has no cards in hand');
{
  const txt = 'Rekindled Flame deals 4 damage to any target.\nAt the beginning of your upkeep, if an opponent has no cards in hand, you may return this card from your graveyard to your hand.';
  check('Rekindled Flame upkeep trigger compiles', comp('If an opponent has no cards in hand, you may return this card from your graveyard to your hand.').supported);
  const r = comp('If an opponent has no cards in hand, you may return this card from your graveyard to your hand.');
  const q = r.requirements[0];
  const go = (emptyOpp, yes) => {
    const t = base(); const f = mk(t, 0, 'graveyard', SC('Rekindled Flame', 'Sorcery', ''));
    if (emptyOpp) for (const c of t.P(1).deck.hand.splice(0)) { c.zone = 'library'; t.P(1).deck.remainingLibrary.push(c); } else mk(t, 1, 'hand', SC('Card', 'Sorcery'));
    if (!emptyOpp && !t.P(1).deck.hand.length) throw new Error('setup');
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: f.instanceId, [q.bind]: yes });
    return t.P(0).deck.hand.some(c => c.instanceId === f.instanceId);
  };
  check('opponent hand empty, yes: returned', go(true, true) === true);
  check('opponent hand empty, no: stays', go(true, false) === false);
  check('opponent has a card: stays even if asked yes', go(false, true) === false);
  { const t = base(); mk(t, 1, 'hand', SC('Card', 'Sorcery')); check('the trigger is dropped while an opponent holds a card', interveningIfFails(t.game, t.P(0).playerId, r.effects, {}) === true); }
}

done();
