// Batch 44 (agent C): From the Catacombs, Their Number Is Legion, Savor the Moment, The Notary Hobbits, Black Panther, Scrounging Bandar,
// Dyadrine, Shipbreaker Kraken, Omarthis (effects-b154C.js, phase.js, flow.js, casting.js, ops.js).   node tests/node/b235.mjs
import { newGame, check, section, done, seedRandom, defByName } from './harness.mjs';
seedRandom(235);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, definitionFor } from '../../src/engine/effects.js';
import { queueTriggers, resolveTrigger } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { gatherRequirements } from '../../src/game/requirements.js';
import { effectivePower } from '../../src/engine/combat.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { castModes } from '../../src/game/casting.js';
import { castText } from '../../src/game/ops.js';
import { exilePlayPermission } from '../../src/engine/effects-catalog.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, rarity: 'common', set: 'tst', collector_number: String(uid), layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b235-def-${++uid}`;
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
const PID = (t, i = 0) => t.P(i).playerId;
const ON = t => e => queueTriggers(t.game, e);
const bf = (t, i) => t.P(i).deck.battlefield.map(c => definitionFor(t.game, c).name);
const gy = (t, i) => t.P(i).deck.graveyard.map(c => definitionFor(t.game, c).name);
const handN = (t, i) => t.P(i).deck.hand.length;
// Gathers the requirements the way the game does (answers: a map of ask-kind or key suffix -> value or function), then resolves.
function play(t, text, name, src, answers = {}, pre = {}) {
  const r = comp(text, name), bindings = { sourceId: src ? src.instanceId : null, onEvent: ON(t), ...pre }, asked = [];
  const ask = (key, build) => { const b = build(); asked.push(b); const a = Object.entries(answers).find(([k]) => b.kind === k || key.endsWith(k)); if (a) return typeof a[1] === 'function' ? a[1](b) : a[1]; if (b.kind === 'confirm') return true; return b.options[0].id; };
  gatherRequirements(t.game, { player: t.P(0), sourceName: name }, r.requirements, bindings, ask, 'k');
  applyEffects(t.game, t.P(0).playerId, r.effects, bindings);
  return { r, bindings, asked };
}
// A trigger of `src` for `event`, gathered and resolved like the game does.
function trigger(t, event, answers = {}) {
  t.game.pendingTriggers = [];
  const q = queueTriggers(t.game, event) || [];
  const tr = t.game.pendingTriggers.shift();
  if (!tr) return { q, tr: null, asked: [] };
  const bd = { ...triggerBindings(t.game, tr), onEvent: ON(t) }, asked = [];
  const ask = (key, build) => { const b = build(); asked.push(b); const a = Object.entries(answers).find(([k]) => b.kind === k || key.endsWith(k)); if (a) return typeof a[1] === 'function' ? a[1](b) : a[1]; if (b.kind === 'confirm') return true; return b.options[0].id; };
  gatherRequirements(t.game, { player: t.P(0), sourceName: tr.sourceName }, tr.compiled.requirements, bd, ask, 'k');
  resolveTrigger(t.game, tr, bd);
  return { q, tr, bd, asked };
}

// Real card texts (copied from the oracle data), as Scryfall-shaped cards.
const CARDS = {
  'From the Catacombs': ['Sorcery', 'Put target creature card from a graveyard onto the battlefield under your control with a corpse counter on it. You take the initiative. If that creature would leave the battlefield, exile it instead of putting it anywhere else.\nEscape—{3}{B}{B}, Exile five other cards from your graveyard. (You may cast this card from your graveyard for its escape cost.)', { cost: '{3}{B}{B}', colors: ['B'] }],
  'Their Number Is Legion': ['Sorcery', 'Create X tapped 2/2 black Necron Warrior artifact creature tokens, then you gain life equal to the number of artifacts you control. Exile Their Number Is Legion.\nYou may cast this card from your graveyard.', { cost: '{X}{B}{B}{B}{B}', colors: ['B'] }],
  'The Notary Hobbits': ['Legendary Creature — Halfling Advisor', "When The Notary Hobbits enter, if they're not a token, create two tokens that are copies of them, except the tokens aren't legendary.\n{T}: Add {C} for each Halfling you control.", { cost: '{3}{G}{G}', colors: ['G'], p: 3, t: 3 }],
  'Black Panther, Wakandan King': ['Legendary Creature — Human Noble Hero', 'First strike\nSurvey the Realm — Whenever Black Panther or another creature you control enters, put a +1/+1 counter on target land you control.\nMine Vibranium — {3}: Move all +1/+1 counters from target land you control onto target creature. If one or more +1/+1 counters are moved this way, you gain that much life and draw a card.', { cost: '{G}{W}', colors: ['G', 'W'], p: 2, t: 2 }],
  'Scrounging Bandar': ['Creature — Cat Monkey', 'This creature enters with two +1/+1 counters on it.\nAt the beginning of your upkeep, you may move any number of +1/+1 counters from this creature onto another target creature.', { cost: '{1}{G}', colors: ['G'], p: 1, t: 1 }],
  'Dyadrine, Synthesis Amalgam': ['Legendary Artifact Creature — Construct', 'Trample\nDyadrine enters with a number of +1/+1 counters on it equal to the amount of mana spent to cast it.\nWhenever you attack, you may remove a +1/+1 counter from each of two creatures you control. If you do, draw a card and create a 2/2 colorless Robot artifact creature token.', { cost: '{X}{G}{W}', colors: ['G', 'W'], p: 0, t: 0 }],
  'Shipbreaker Kraken': ['Creature — Kraken', "{6}{U}{U}: Monstrosity 4. (If this creature isn't monstrous, put four +1/+1 counters on it and it becomes monstrous.)\nWhen this creature becomes monstrous, tap up to four target creatures. Those creatures don't untap during their controllers' untap steps for as long as you control this creature.", { cost: '{4}{U}{U}', colors: ['U'], p: 6, t: 6 }],
  'Omarthis, Ghostfire Initiate': ['Legendary Creature — Spirit Snake', 'Omarthis enters with X +1/+1 counters on it.\nWhenever you put one or more +1/+1 counters on another colorless creature, you may put a +1/+1 counter on Omarthis.\nWhen Omarthis dies, manifest a number of cards from the top of your library equal to the number of counters on it.', { cost: '{X}{X}', colors: [], p: 0, t: 0 }],
  'Headliner Scarlett': ['Legendary Creature — Human Warlock', "Haste\nWhen Headliner Scarlett enters, creatures target player controls can't block this turn.\nAt the beginning of your upkeep, exile the top card of your library face down. You may look at and play that card this turn.", { cost: '{3}{R}', colors: ['R'], p: 3, t: 3 }],
  'Nightveil Specter': ['Creature — Specter', 'Flying\nWhenever this creature deals combat damage to a player, that player exiles the top card of their library.\nYou may play lands and cast spells from among cards exiled with this creature.', { cost: '{U/B}{U/B}{U/B}', colors: ['U', 'B'], keywords: ['Flying'], p: 2, t: 3 }],
  'Azra Oddsmaker': ['Creature — Azra Warrior', 'At the beginning of combat on your turn, you may discard a card. If you do, choose a creature. Whenever that creature deals combat damage to a player this turn, you draw two cards.', { cost: '{1}{B}{R}', colors: ['B', 'R'], p: 3, t: 3 }],
  'O-Kagachi, Vengeful Kami': ['Legendary Creature — Dragon Spirit', 'Flying, trample\nWhenever O-Kagachi deals combat damage to a player, if that player attacked you during their last turn, exile target nonland permanent that player controls.', { cost: '{1}{W}{U}{B}{R}{G}', colors: ['W', 'U', 'B', 'R', 'G'], keywords: ['Flying', 'Trample'], p: 7, t: 7 }],
  'Bristlebud Farmer': ['Creature — Plant Druid', "Trample\nWhen this creature enters, create two Food tokens. (They're artifacts with \"{2}, {T}, Sacrifice this token: You gain 3 life.\")\nWhenever this creature attacks, you may sacrifice a Food. If you do, mill three cards. You may put a permanent card from among them into your hand.", { cost: '{2}{G}{G}', colors: ['G'], keywords: ['Trample'], p: 5, t: 4 }],
  'Furious Rise': ['Enchantment', 'At the beginning of your end step, if you control a creature with power 4 or greater, exile the top card of your library. You may play that card until you exile another card with this enchantment.', { cost: '{2}{R}', colors: ['R'] }],
  'Savor the Moment': ['Sorcery', 'Take an extra turn after this one. Skip the untap step of that turn.', { cost: '{1}{U}{U}', colors: ['U'] }],
};
const SCR = name => { const [ty, tx, x] = CARDS[name]; return SC(name, ty, tx, x); };
const cardOf = (t, i, zone, name) => mk(t, i, zone, SCR(name));
const defOfName = name => scryfallToDefinition(SCR(name));
const supportedOf = name => analyzeDefinitionSupport(defOfName(name));
const full = name => !!supportedOf(name).fullyAutomated;
const why = name => JSON.stringify({ u: supportedOf(name).unsupported, s: supportedOf(name).spell?.reasons, t: (supportedOf(name).triggers || []).map(x => x.unsupported), a: (supportedOf(name).activated || []).map(x => x.reasons) }).slice(0, 400);

section('From the Catacombs: reanimate from any graveyard under my control with a corpse counter, take the initiative, exile if it would leave');
{
  const TXT = 'Put target creature card from a graveyard onto the battlefield under your control with a corpse counter on it. You take the initiative. If that creature would leave the battlefield, exile it instead of putting it anywhere else.';
  const r = comp(TXT, 'From the Catacombs');
  check('reads', r.supported && !r.unsupported.length && r.effects.length === 4 && r.effects[1].counter === 'corpse', JSON.stringify(r));
  check('the same wording with another counter stays by hand', !comp(TXT.replace('corpse', 'doom'), 'From the Catacombs').supported);
  const t = base();
  const big = mk(t, 1, 'graveyard', SC('Dead Giant', 'Creature — Giant', '', { p: 4, t: 4 }));
  mk(t, 1, 'graveyard', SC('Dead Spell', 'Sorcery'));
  const asked = [];
  const x = play(t, TXT, 'From the Catacombs', null, { 'graveyard-target': b => { asked.push(b.options.map(o => o.label || o.name || o.id)); return big.instanceId; } });
  const onBf = t.P(0).deck.battlefield.find(c => c.instanceId === big.instanceId);
  check('only creature cards are offered', asked.length === 1 && asked[0].length === 1, JSON.stringify(asked));
  check("the opponent's creature enters under MY control", !!onBf && onBf.controllerId === PID(t, 0), JSON.stringify(bf(t, 0)));
  check('it has a corpse counter', onBf?.counters?.corpse === 1, JSON.stringify(onBf?.counters));
  check('it is marked to be exiled if it would leave', (onBf?.temporaryEffects || []).some(e => e.kind === 'exile-if-leaves'), JSON.stringify(onBf?.temporaryEffects));
  check('the initiative is requested for me', r.effects.some(e => e.kind === 'request-special' && e.special === 'initiative'));
  // Escape stays a graveyard cast option: the card itself is supported with no gaps
}

section('Their Number Is Legion: cast from the graveyard; exiled as it resolves');
{
  const t = base();
  const c = cardOf(t, 0, 'graveyard', 'Their Number Is Legion');
  const modes = castModes(t.game, t.P(0), c, definitionFor(t.game, c));
  check('castable from my graveyard for its mana cost', modes.some(m => m.id === 'normal' && /B/.test(m.cost)), JSON.stringify(modes));
  const theirs = cardOf(t, 1, 'graveyard', 'Their Number Is Legion');
  check("not castable from an opponent's graveyard by me", !castModes(t.game, t.P(0), theirs, definitionFor(t.game, theirs)).some(m => m.id === 'normal'));
  const h = cardOf(t, 0, 'hand', 'Their Number Is Legion');
  check('the hand cast is unchanged (one normal mode)', castModes(t.game, t.P(0), h, definitionFor(t.game, h)).filter(m => m.id === 'normal').length === 1);
  const ct = castText(CARDS['Their Number Is Legion'][1]);
  check('the graveyard-cast line is not a resolution effect', !/graveyard/.test(ct) && comp(ct, 'Their Number Is Legion').supported && comp(ct, 'Their Number Is Legion').effects.some(e => e.kind === 'exile-self'), ct);
}

section('Savor the Moment: an extra turn whose untap step is skipped');
{
  const r = comp('Take an extra turn after this one. Skip the untap step of that turn.', 'Savor the Moment');
  check('reads', r.supported && r.effects.length === 1 && r.effects[0].kind === 'b154C-extra-turn-skip-untap', JSON.stringify(r));
  check('the plain extra turn is unchanged', comp('Take an extra turn after this one.').effects[0].kind === 'extra-turn');
  const t = newGame(['simic', 'simic']); t.keepAll();
  const land = t.P(0).deck.battlefield.find(c => /Land/.test(definitionFor(t.game, c)?.typeLine || '')) || (() => { const x = t.give(0, 'Forest', 'battlefield'); return t.P(0).deck.battlefield.find(c => c.instanceId === x.instanceId) || x; })();
  land.tapped = true;
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null });
  check('the queue holds my extra turn', t.game.extraTurnQueue.length === 1);
  t.end(0);
  check('I take the extra turn', t.game.activePlayerId === PID(t, 0), t.game.activePlayerId);
  check('my land stayed tapped (no untap step)', land.tapped === true);
  check('the turn is marked', t.game.skipUntapTurn === t.game.turnNumber);
  t.end(0);
  check('then the opponent has a normal turn', t.game.activePlayerId === PID(t, 1));
  check('the mark is cleared for the other turn', t.game.skipUntapTurn !== t.game.turnNumber);
  t.end(1);
  check('my next normal turn untaps the land', t.game.activePlayerId === PID(t, 0) && land.tapped === false, `${land.tapped}`);
}

section('The Notary Hobbits: two non-legendary token copies, only when the Hobbits are not a token');
{
  const t = base();
  const h = cardOf(t, 0, 'battlefield', 'The Notary Hobbits');
  const ev = c => ({ type: 'enters-battlefield', sourceId: c.instanceId, definitionId: c.definitionId, controllerId: PID(t, 0), typeLine: 'Legendary Creature — Halfling Advisor', token: !!c.token });
  const x = trigger(t, ev(h));
  const copies = t.P(0).deck.battlefield.filter(c => c.instanceId !== h.instanceId && definitionFor(t.game, c).name === 'The Notary Hobbits');
  check('the trigger fires', !!x.tr, JSON.stringify(x.q));
  check('two copies are created', copies.length === 2, JSON.stringify(bf(t, 0)));
  check('the copies are tokens and are not legendary', copies.every(c => c.token && !/Legendary/.test(definitionFor(t.game, c).typeLine || '')), JSON.stringify(copies.map(c => definitionFor(t.game, c).typeLine)));
  check('the original stays legendary', /Legendary/.test(definitionFor(t.game, h).typeLine));
  // a token Hobbits entering does not copy again
  const t2 = base();
  const h2 = cardOf(t2, 0, 'battlefield', 'The Notary Hobbits'); h2.token = true;
  trigger(t2, { type: 'enters-battlefield', sourceId: h2.instanceId, definitionId: h2.definitionId, controllerId: PID(t2, 0), typeLine: 'Legendary Creature — Halfling Advisor', token: true });
  check('a token Hobbits makes no copies', t2.P(0).deck.battlefield.length === 1 + t2.P(0).deck.battlefield.filter(c => c.instanceId !== h2.instanceId).length && t2.P(0).deck.battlefield.filter(c => definitionFor(t2.game, c).name === 'The Notary Hobbits').length === 1, JSON.stringify(bf(t2, 0)));
}

section('Black Panther: move all +1/+1 counters from a land onto a creature; gain that much and draw');
{
  const TXT = 'Move all +1/+1 counters from target land you control onto target creature. If one or more +1/+1 counters are moved this way, you gain that much life and draw a card.';
  const r = comp(TXT, 'Black Panther, Wakandan King');
  check('reads with two targets', r.supported && r.requirements.length === 2 && r.requirements[0].scope === 'target land you control' && r.requirements[1].scope === 'target creature', JSON.stringify(r));
  const setup = n => {
    const t = base(); const land = mk(t, 0, 'battlefield', SC('Quest Land', 'Land')); const cr = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
    if (n) land.counters = { '+1/+1': n };
    return { t, land, cr };
  };
  { const { t, land, cr } = setup(3); const life = t.P(0).life, h0 = handN(t, 0);
    play(t, TXT, 'Black Panther, Wakandan King', null, { target: b => (/land/.test(b.prompt || b.title || '') ? land.instanceId : cr.instanceId) });
    check('three counters moved off the land', !land.counters?.['+1/+1'], JSON.stringify(land.counters));
    check('they are on the creature (even an opponent\'s)', cr.counters?.['+1/+1'] === 3, JSON.stringify(cr.counters));
    check('I gained 3 life and drew a card', t.P(0).life === life + 3 && handN(t, 0) === h0 + 1, `${life} -> ${t.P(0).life}, hand ${h0} -> ${handN(t, 0)}`); }
  { const { t, land, cr } = setup(0); const life = t.P(0).life, h0 = handN(t, 0);
    play(t, TXT, 'Black Panther, Wakandan King', null, { target: b => (/land/.test(b.prompt || b.title || '') ? land.instanceId : cr.instanceId) });
    check('no counters on the land: no life, no card', t.P(0).life === life && handN(t, 0) === h0 && !cr.counters?.['+1/+1'], `${life} -> ${t.P(0).life}`); }
  check('the whole card is automatic', full('Black Panther, Wakandan King'), why('Black Panther, Wakandan King'));
}

section('Scrounging Bandar: move any number of +1/+1 counters onto another creature (0 = none)');
{
  const TXT = 'You may move any number of +1/+1 counters from this creature onto another target creature.';
  const r = comp(TXT, 'Scrounging Bandar');
  check('reads: a number and an "another" target', r.supported && r.requirements.some(q => q.kind === 'number') && r.requirements.some(q => q.kind === 'target' && q.notSource), JSON.stringify(r));
  const setup = () => { const t = base(); const b = cardOf(t, 0, 'battlefield', 'Scrounging Bandar'); b.counters = { '+1/+1': 2 }; const o = mk(t, 0, 'battlefield', SC('Friend', 'Creature — Elf', '', { p: 1, t: 1 })); return { t, b, o }; };
  { const { t, b, o } = setup();
    const x = trigger(t, { type: 'upkeep', playerId: PID(t, 0), turnNumber: 3 }, { number: 1, target: o.instanceId });
    check('the upkeep trigger fires', !!x.tr, JSON.stringify(x.q));
    check('one counter moved: 1 left here, 1 there', b.counters['+1/+1'] === 1 && o.counters?.['+1/+1'] === 1, JSON.stringify([b.counters, o.counters])); }
  { const { t, b, o } = setup(); trigger(t, { type: 'upkeep', playerId: PID(t, 0), turnNumber: 3 }, { number: 0, target: o.instanceId });
    check('0 = nothing moves', b.counters['+1/+1'] === 2 && !o.counters?.['+1/+1'], JSON.stringify([b.counters, o.counters])); }
  { const { t, b, o } = setup(); trigger(t, { type: 'upkeep', playerId: PID(t, 0), turnNumber: 3 }, { number: 9, target: o.instanceId });
    check('asking for more than it has moves only what it has', !b.counters['+1/+1'] && o.counters?.['+1/+1'] === 2, JSON.stringify([b.counters, o.counters])); }
  { const { t, b } = setup(); const x = trigger(t, { type: 'upkeep', playerId: PID(t, 1), turnNumber: 3 });
    check("not on an opponent's upkeep", !x.tr); }
}

section('Dyadrine: remove a +1/+1 counter from each of two creatures; if you do, draw and make a Robot');
{
  const setup = (n1, n2) => {
    const t = base(); const d = cardOf(t, 0, 'battlefield', 'Dyadrine, Synthesis Amalgam'); d.counters = { '+1/+1': n1 };   // 0/0 without counters: set them before anything else triggers a state check
    const a = mk(t, 0, 'battlefield', SC('A', 'Creature — Elf', '', { p: 1, t: 1 })), b = mk(t, 0, 'battlefield', SC('B', 'Creature — Elf', '', { p: 1, t: 1 }));
    if (n2) a.counters = { '+1/+1': n2 };
    return { t, d, a, b };
  };
  const atk = (t, c) => ({ type: 'attackers-declared', controllerId: PID(t, 0), attackers: [c.instanceId], defenders: [PID(t, 1)], attacks: [{ id: c.instanceId, defenderId: PID(t, 1) }] });
  { const { t, d, a } = setup(2, 1); const h0 = handN(t, 0);
    const x = trigger(t, atk(t, d), { 'yes-no': true, 'cards154C': [d.instanceId, a.instanceId] });
    check('the attack trigger fires', !!x.tr, JSON.stringify(x.q));
    const robots = t.P(0).deck.battlefield.filter(c => definitionFor(t.game, c).name === 'Robot');
    check('a counter came off each of the two creatures', d.counters['+1/+1'] === 1 && !a.counters?.['+1/+1'], JSON.stringify([d.counters, a.counters]));
    check('I drew a card and got a 2/2 Robot', handN(t, 0) === h0 + 1 && robots.length === 1, `${h0} -> ${handN(t, 0)}, ${robots.length}`); }
  { const { t, d, a } = setup(2, 1); const h0 = handN(t, 0);
    trigger(t, atk(t, d), { 'yes-no': false, 'cards154C': [d.instanceId, a.instanceId] });
    check('declined: nothing changes', d.counters['+1/+1'] === 2 && a.counters['+1/+1'] === 1 && handN(t, 0) === h0 && !t.P(0).deck.battlefield.some(c => definitionFor(t.game, c).name === 'Robot')); }
  { const { t, d, a, b } = setup(2, 0); const h0 = handN(t, 0);
    trigger(t, atk(t, d), { 'yes-no': true });
    check('only one creature has a counter: nothing is removed, no reward', d.counters['+1/+1'] === 2 && handN(t, 0) === h0 && !t.P(0).deck.battlefield.some(c => definitionFor(t.game, c).name === 'Robot'), JSON.stringify(d.counters)); }
}

section('Shipbreaker Kraken: up to four creatures tapped and held while I control it');
{
  const TXT = "Tap up to four target creatures. Those creatures don't untap during their controllers' untap steps for as long as you control this creature.";
  const r = comp(TXT, 'Shipbreaker Kraken');
  check('reads', r.supported && r.effects[0].kind === 'tap-many' && r.effects[1].kind === 'b154C-lock-many', JSON.stringify(r));
  check('"up to five" stays by hand', !comp(TXT.replace('four', 'five'), 'Shipbreaker Kraken').supported);
  const t = base(); const k = cardOf(t, 0, 'battlefield', 'Shipbreaker Kraken');
  const a = mk(t, 1, 'battlefield', SC('Opp A', 'Creature — Elf', '', { p: 1, t: 1 })), b = mk(t, 1, 'battlefield', SC('Opp B', 'Creature — Elf', '', { p: 1, t: 1 })), c = mk(t, 1, 'battlefield', SC('Opp C', 'Creature — Elf', '', { p: 1, t: 1 }));
  play(t, TXT, 'Shipbreaker Kraken', k, { 'multi-target': [a.instanceId, b.instanceId] });
  check('the two chosen are tapped, the third is not', a.tapped && b.tapped && !c.tapped, JSON.stringify([a.tapped, b.tapped, c.tapped]));
  check('both carry the lock', [a, b].every(x => (x.temporaryEffects || []).some(e => e.kind === 'no-untap-while' && e.sourceId === k.instanceId)));
  t.end(0);
  check("their untap step: they stay tapped while I control it", t.game.activePlayerId === PID(t, 1) && a.tapped && b.tapped, `${a.tapped} ${b.tapped} ${t.game.activePlayerId}`);
  t.end(1); t.end(0);
  check('still tapped a turn later (the lock is not used up)', t.game.activePlayerId === PID(t, 1) && a.tapped && b.tapped, `${a.tapped} ${b.tapped}`);
  // the lock ends when I stop controlling the Kraken
  t.P(0).deck.battlefield.splice(t.P(0).deck.battlefield.indexOf(k), 1); k.controllerId = PID(t, 1); t.P(1).deck.battlefield.push(k);
  t.end(1); t.end(0);
  check('once I do not control it they untap again', t.game.activePlayerId === PID(t, 1) && !a.tapped && !b.tapped, `${a.tapped} ${b.tapped} ${t.game.activePlayerId}`);
}

section('Omarthis: manifest as many cards as the counters it had when it died');
{
  const TXT = 'Manifest a number of cards from the top of your library equal to the number of counters on it.';
  const r = comp(TXT, 'Omarthis, Ghostfire Initiate');
  check('reads', r.supported && r.effects[0].kind === 'b154C-manifest-n', JSON.stringify(r));
  check('manifesting "the top card" still reads as before', comp('Manifest the top card of your library.').effects[0].kind === 'manifest');
  const t = base(); const o = cardOf(t, 0, 'battlefield', 'Omarthis, Ghostfire Initiate'); o.counters = { '+1/+1': 3 };
  const lib0 = t.P(0).deck.remainingLibrary.length;
  // it dies: last-known counters ride on the event
  o.counters = {}; t.P(0).deck.battlefield.splice(t.P(0).deck.battlefield.indexOf(o), 1); o.zone = 'graveyard'; t.P(0).deck.graveyard.push(o);
  const x = trigger(t, { type: 'dies', sourceId: o.instanceId, definitionId: o.definitionId, controllerId: PID(t, 0), ownerId: PID(t, 0), typeLine: 'Legendary Creature — Spirit Snake', last: { power: 3, counters: { '+1/+1': 3 } } });
  check('the death trigger fires', !!x.tr, JSON.stringify(x.q));
  const fd = t.P(0).deck.battlefield.filter(c => c.faceDownKind === 'manifest');
  check('three cards manifested from the top', fd.length === 3 && t.P(0).deck.remainingLibrary.length === lib0 - 3, `${fd.length} manifested, library ${lib0} -> ${t.P(0).deck.remainingLibrary.length}`);
  const t2 = base(); const o2 = cardOf(t2, 0, 'graveyard', 'Omarthis, Ghostfire Initiate');
  trigger(t2, { type: 'dies', sourceId: o2.instanceId, definitionId: o2.definitionId, controllerId: PID(t2, 0), ownerId: PID(t2, 0), typeLine: 'Legendary Creature — Spirit Snake', last: { power: 0, counters: {} } });
  check('no counters: nothing is manifested', !t2.P(0).deck.battlefield.some(c => c.faceDownKind === 'manifest'));
}

section('Headliner Scarlett: target player\'s creatures can\'t block; upkeep: exile the top card face down and play it this turn');
{
  const t = base(); const h = cardOf(t, 0, 'battlefield', 'Headliner Scarlett');
  const mine = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Elf', '', { p: 1, t: 1 })), theirs = mk(t, 1, 'battlefield', SC('Theirs', 'Creature — Elf', '', { p: 1, t: 1 })), land = mk(t, 1, 'battlefield', SC('Their Land', 'Land'));
  const x = trigger(t, { type: 'enters-battlefield', sourceId: h.instanceId, definitionId: h.definitionId, controllerId: PID(t, 0), typeLine: 'Legendary Creature — Human Warlock' }, { player: PID(t, 1) });
  const cant = c => (c.temporaryEffects || []).some(e => e.kind === 'combat-restriction' && e.restriction === 'cant-block');
  check('the enter trigger fires and asks for a player', !!x.tr && x.asked.some(a => a.kind === 'choose-one' || /player/i.test(a.title || a.prompt || '')), JSON.stringify(x.asked.map(a => a.kind)));
  check("their creature can't block, mine can, their land is untouched", cant(theirs) && !cant(mine) && !cant(land), JSON.stringify([cant(theirs), cant(mine), cant(land)]));
  check('the restriction ends at cleanup', (theirs.temporaryEffects || []).find(e => e.restriction === 'cant-block')?.expires === 'cleanup');
  // upkeep
  const top0 = t.P(0).deck.remainingLibrary[0];
  trigger(t, { type: 'upkeep', playerId: PID(t, 0), turnNumber: 3 });
  const ex = t.P(0).deck.exile.find(c => c.instanceId === top0.instanceId);
  check('the top card is exiled and I may play it this turn', !!ex && ex.playPermission?.playerId === PID(t, 0) && ex.playPermission.until === 'turn', JSON.stringify([!!ex, ex?.playPermission]));
  const t2 = base(); const h2 = cardOf(t2, 0, 'battlefield', 'Headliner Scarlett'); const top1 = t2.P(0).deck.remainingLibrary[0];
  trigger(t2, { type: 'upkeep', playerId: PID(t2, 1), turnNumber: 3 });
  check("not on an opponent's upkeep", t2.P(0).deck.remainingLibrary[0] === top1);
}

section('Nightveil Specter: the static play permission is its own line, not part of the trigger');
{
  const t = base(); const s = cardOf(t, 0, 'battlefield', 'Nightveil Specter');
  const top = t.P(1).deck.remainingLibrary[0];
  const x = trigger(t, { type: 'combat-damage-player', sourceId: s.instanceId, playerId: PID(t, 1), controllerId: PID(t, 0), amount: 2 });
  check('the trigger fires', !!x.tr, JSON.stringify(x.q));
  check("the opponent's top card is exiled", !!t.P(1).deck.exile.find(c => c.instanceId === top.instanceId), JSON.stringify(t.P(1).deck.exile.map(c => c.instanceId)));
  const ex = t.P(1).deck.exile.find(c => c.instanceId === top.instanceId);
  check('I may play it (static permission), the opponent may not', !!exilePlayPermission(t.game, t.P(0), ex) && !exilePlayPermission(t.game, t.P(1), ex));
  check('the trigger text is only the exile', x.tr && !/may play/i.test(x.tr.effectText), x.tr?.effectText);
}

section('Azra Oddsmaker: discard to choose a creature; it draws me two cards each time it connects this turn');
{
  const setup = () => { const t = base(); const az = cardOf(t, 0, 'battlefield', 'Azra Oddsmaker'); const c = mk(t, 1, 'battlefield', SC('Chosen', 'Creature — Elf', '', { p: 2, t: 2 })); const other = mk(t, 0, 'battlefield', SC('Other', 'Creature — Elf', '', { p: 2, t: 2 })); mk(t, 0, 'hand', SC('Spare', 'Sorcery')); return { t, az, c, other }; };
  const hit = (t, src) => ({ type: 'combat-damage-player', sourceId: src.instanceId, definitionId: src.definitionId, controllerId: src.controllerId || PID(t, 0), playerId: PID(t, 1), amount: 2 });
  { const { t, az, c, other } = setup();
    const x = trigger(t, { type: 'begin-combat', playerId: PID(t, 0), controllerId: PID(t, 0), turnNumber: 3 }, { 'yes-no': true, 'choose-one': c.instanceId });
    check('the combat trigger fires and watches the chosen creature', !!x.tr && (t.game.delayedTriggers || []).some(d => d.when?.b154C?.cardId === c.instanceId), JSON.stringify([x.q?.length, t.game.delayedTriggers]));
    const h0 = handN(t, 0);
    const y = trigger(t, hit(t, other));
    check('another creature connecting draws nothing', !y.tr && handN(t, 0) === h0, `${handN(t, 0)} vs ${h0}`);
    const z = trigger(t, hit(t, c));
    check('the chosen creature connecting draws two', !!z.tr && handN(t, 0) === h0 + 2, `${h0} -> ${handN(t, 0)}`);
    const z2 = trigger(t, hit(t, c));
    check('and again on a second hit the same turn', handN(t, 0) === h0 + 4, `${handN(t, 0)}`);
    t.game.turnNumber += 1;
    const w = trigger(t, hit(t, c));
    check('next turn the watcher is gone', !w.tr && handN(t, 0) === h0 + 4 && !(t.game.delayedTriggers || []).length, `${handN(t, 0)} ${JSON.stringify(t.game.delayedTriggers)}`); }
  { const { t, az, c } = setup(); const h0 = handN(t, 0);
    trigger(t, { type: 'begin-combat', playerId: PID(t, 0), controllerId: PID(t, 0), turnNumber: 3 }, { 'yes-no': false, 'choose-one': c.instanceId });
    check('declining the discard: nothing is watched and nothing is discarded', !(t.game.delayedTriggers || []).length && handN(t, 0) === h0, JSON.stringify(t.game.delayedTriggers)); }
}

section('O-Kagachi: exile a permanent only if the damaged player attacked me during their last turn');
{
  const setup = attack => {
    const t = newGame(['simic', 'simic']); t.keepAll();
    const k = mk(t, 0, 'battlefield', SCR('O-Kagachi, Vengeful Kami')); const pg = mk(t, 1, 'battlefield', SC('Their Idol', 'Artifact')); const ld = mk(t, 1, 'battlefield', SC('Their Swamp', 'Land'));
    const atkr = mk(t, 1, 'battlefield', SC('Raider', 'Creature — Elf', '', { p: 1, t: 1 }));
    t.end(0);   // their turn (2)
    if (attack) queueTriggers(t.game, { type: 'attackers-declared', controllerId: PID(t, 1), attackers: [atkr.instanceId], defenders: [PID(t, 0)], attacks: [{ id: atkr.instanceId, defenderId: PID(t, 0) }] });
    t.end(1);   // back to my turn (3)
    return { t, k, pg, ld };
  };
  const hit = (t, k) => ({ type: 'combat-damage-player', sourceId: k.instanceId, definitionId: k.definitionId, controllerId: PID(t, 0), playerId: PID(t, 1), amount: 7 });
  { const { t, k, pg, ld } = setup(true);
    check('their attack on me is remembered after their turn', (t.P(1).attackedLastTurnB154C || []).includes(PID(t, 0)), JSON.stringify(t.P(1).attackedLastTurnB154C));
    const x = trigger(t, hit(t, k), { target: pg.instanceId });
    check('the trigger fires and exiles the chosen nonland permanent', !!x.tr && !bf(t, 1).includes('Their Idol') && bf(t, 1).includes('Their Swamp'), JSON.stringify([bf(t, 1), x.q?.length])); }
  { const { t, k, pg } = setup(false);
    const x = trigger(t, hit(t, k), { target: pg.instanceId });
    check('they did not attack me last turn: nothing is exiled', bf(t, 1).includes('Their Idol'), JSON.stringify(bf(t, 1))); }
  { // they attacked someone else (3 players): not me
    const t = newGame(['simic', 'simic', 'simic']); t.keepAll();
    const k = mk(t, 0, 'battlefield', SCR('O-Kagachi, Vengeful Kami')); const pg = mk(t, 1, 'battlefield', SC('Their Idol', 'Artifact')); const atkr = mk(t, 1, 'battlefield', SC('Raider', 'Creature — Elf', '', { p: 1, t: 1 }));
    t.end(0);
    queueTriggers(t.game, { type: 'attackers-declared', controllerId: PID(t, 1), attackers: [atkr.instanceId], defenders: [PID(t, 2)], attacks: [{ id: atkr.instanceId, defenderId: PID(t, 2) }] });
    t.end(1); t.end(2);
    trigger(t, hit(t, k), { target: pg.instanceId });
    check('they attacked a third player, not me: nothing is exiled', bf(t, 1).includes('Their Idol'), JSON.stringify(bf(t, 1))); }
  { const { t } = setup(true); t.end(0); t.end(1);
    check('a turn later their record is replaced (they did not attack in it)', !(t.P(1).attackedLastTurnB154C || []).includes(PID(t, 0)), JSON.stringify(t.P(1).attackedLastTurnB154C)); }
}

section('Bristlebud Farmer: sacrifice a Food, mill three, take a permanent card from among them');
{
  const setup = food => {
    const t = base(); const f = cardOf(t, 0, 'battlefield', 'Bristlebud Farmer'); const fd = food ? mk(t, 0, 'battlefield', SC('Food', 'Token Artifact — Food')) : null;
    const lib = t.P(0).deck.remainingLibrary; lib.splice(0, 3, ...[SC('Mill Land', 'Land'), SC('Mill Bear', 'Creature — Bear', '', { p: 2, t: 2 }), SC('Mill Spell', 'Sorcery')].map(s => { const c = mk(t, 0, 'library', s); lib.splice(lib.indexOf(c), 1); return c; }));
    return { t, f, fd, lib };
  };
  const atk = (t, f) => ({ type: 'attacks', sourceId: f.instanceId, definitionId: f.definitionId, controllerId: PID(t, 0), defenderId: PID(t, 1) });
  const names = (t, z) => t.P(0).deck[z].map(c => definitionFor(t.game, c).name);
  { const { t, f, fd, lib } = setup(true); const bear = lib[1];
    const x = trigger(t, atk(t, f), { 'yes-no': true, confirm: true, 'choose-many': b => [bear.instanceId] });
    check('the attack trigger fires', !!x.tr, JSON.stringify(x.q?.length));
    check('the Food was sacrificed', !names(t, 'battlefield').includes('Food'), JSON.stringify(names(t, 'battlefield')));
    check('the three cards were milled and the picked permanent is in my hand', names(t, 'hand').includes('Mill Bear') && names(t, 'graveyard').includes('Mill Land') && names(t, 'graveyard').includes('Mill Spell') && !names(t, 'graveyard').includes('Mill Bear'), JSON.stringify([names(t, 'hand'), names(t, 'graveyard')])); }
  { const { t, f, lib } = setup(true); const top = lib[0].instanceId;
    const x = trigger(t, atk(t, f), { 'yes-no': false, confirm: false });
    check('declined: nothing milled, the Food stays, and the top cards were never shown', t.P(0).deck.remainingLibrary[0].instanceId === top && names(t, 'battlefield').includes('Food') && !(x.asked || []).some(a => /mill/i.test(a.title || a.prompt || '')), JSON.stringify((x.asked || []).map(a => [a.kind, a.title]))); }
  { const { t, f, lib } = setup(false); const top = lib[0].instanceId;
    const x = trigger(t, atk(t, f), { 'yes-no': true, confirm: true });
    check('no Food: nothing milled and the top cards were never shown', t.P(0).deck.remainingLibrary[0].instanceId === top && !(x.asked || []).some(a => /mill/i.test(a.title || a.prompt || '')), JSON.stringify((x.asked || []).map(a => [a.kind, a.title]))); }
}

section('Furious Rise: exile the top card at my end step (with a power 4+ creature); only the latest exiled card stays playable');
{
  const setup = big => { const t = base(); const fr = cardOf(t, 0, 'battlefield', 'Furious Rise'); mk(t, 0, 'battlefield', SC(big ? 'Big' : 'Small', 'Creature — Giant', '', { p: big ? 4 : 3, t: 4 })); return { t, fr }; };
  const end = (t, who = 0) => ({ type: 'end-step', playerId: PID(t, who) });
  { const { t, fr } = setup(true);
    const c1 = t.P(0).deck.remainingLibrary[0], c2 = t.P(0).deck.remainingLibrary[1];
    const x = trigger(t, end(t));
    check('the trigger fires and exiles the top card, playable', !!x.tr && t.P(0).deck.exile.some(c => c.instanceId === c1.instanceId && c.playPermission?.playerId === PID(t, 0)), JSON.stringify(t.P(0).deck.exile.map(c => [c.instanceId, c.playPermission])));
    check('I may play it (permission offered)', !!exilePlayPermission(t.game, t.P(0), t.P(0).deck.exile.find(c => c.instanceId === c1.instanceId)));
    trigger(t, end(t));
    const e1 = t.P(0).deck.exile.find(c => c.instanceId === c1.instanceId), e2 = t.P(0).deck.exile.find(c => c.instanceId === c2.instanceId);
    check('the next exile takes the permission from the first card and gives it to the second', !!e1 && !e1.playPermission && !!e2?.playPermission, JSON.stringify([e1?.playPermission, e2?.playPermission])); }
  { const { t } = setup(false); const top = t.P(0).deck.remainingLibrary[0];
    const x = trigger(t, end(t));
    check('no creature with power 4 or greater: nothing exiled', t.P(0).deck.remainingLibrary[0] === top && !t.P(0).deck.exile.length, `${t.P(0).deck.exile.length}`); }
  { const { t } = setup(true); const x = trigger(t, end(t, 1));
    check("not at an opponent's end step", !x.tr); }
}
done();
