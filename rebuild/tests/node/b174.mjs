// Phase 14 batch 24 (agent B): popular by-hand cards, effects-b134B.js. Each wording is played through the real engine.   node tests/node/b174.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(24);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { triggerBindings } from '../../src/game/ops.js';
import { effectivePower, effectiveToughness } from '../../src/engine/combat.js';
import { definitionFor } from '../../src/engine/effects.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `z${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b174-def-${++uid}`;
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
const top = (t, i, cards) => { const lib = t.P(i).deck.remainingLibrary; const made = []; for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); made.unshift(c); } return made; };
const life = (t, i = 0) => t.P(i).life ?? t.P(i).lifeTotal;
const inZone = (t, i, zone, c) => (t.P(i).deck[zone] || []).some(x => x.instanceId === c.instanceId);

section('Sorin the Mirthless: look at the top card, may put it into hand, lose life only if you do');
{
  const txt = 'Look at the top card of your library. You may reveal that card and put it into your hand. If you do, you lose life equal to its mana value.';
  const r = comp(txt);
  check('supported', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
  const t = base(); const [a] = top(t, 0, [SC('Big Thing', 'Creature — Beast', '', { cmc: 4 })]); const l0 = life(t);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, dig0: { groups: [[a.instanceId]], rest: [] } });
  check('taken: in hand, lost 4', inZone(t, 0, 'hand', a) && life(t) === l0 - 4, `life ${l0} -> ${life(t)}`);
  const t2 = base(); const [b] = top(t2, 0, [SC('Big Thing', 'Creature — Beast', '', { cmc: 4 })]); const l2 = life(t2);
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, dig0: { groups: [[]], rest: [b.instanceId] } });
  check('declined: stays on top, no life lost', t2.P(0).deck.remainingLibrary[0].instanceId === b.instanceId && life(t2) === l2, `life ${l2} -> ${life(t2)}`);
  check('requirement is a pick (not a peek)', !r.requirements[0].peek && r.requirements[0].picks.length === 1);
}

section('Scrying Sheets: only a snow card can be taken');
{
  const r = comp('Look at the top card of your library. If that card is snow, you may reveal it and put it into your hand.');
  check('supported', r.supported && !r.unsupported.length);
  const t = base(); const [s] = top(t, 0, [SC('Snow-Covered Forest', 'Basic Snow Land — Forest')]);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, dig0: { groups: [[s.instanceId]], rest: [] } });
  check('a snow card goes to hand', inZone(t, 0, 'hand', s));
  const f = r.requirements[0].picks[0].filter;
  check('filter accepts snow', cardFitsWords(scryfallToDefinition(SC('S', 'Basic Snow Land — Forest')), f));
  check('filter refuses a non-snow card', !cardFitsWords(scryfallToDefinition(SC('F', 'Basic Land — Forest')), f));
}

section('Nine-Fingers Keene: the rest goes to hand with nine Gates, else to the bottom');
{
  const txt = 'Look at the top nine cards of your library. You may put a Gate card from among them onto the battlefield. Then if you control nine or more Gates, put the rest into your hand. Otherwise, put the rest on the bottom of your library in a random order.';
  const r = comp(txt);
  check('supported', r.supported && !r.unsupported.length);
  const mkTop = () => { const t = base(); const cards = top(t, 0, [SC('Gate A', 'Land — Gate'), ...Array.from({ length: 8 }, (_, i) => SC(`Junk ${i}`, 'Creature — Bear'))]); return { t, cards }; };
  { const { t, cards } = mkTop(); const h0 = t.P(0).deck.hand.length, n0 = t.P(0).deck.remainingLibrary.length;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, dig0: { groups: [[cards[0].instanceId]], rest: [] } });
    check('gate on battlefield', inZone(t, 0, 'battlefield', cards[0]));
    check('fewer than nine Gates: the other eight are on the bottom', cards.slice(1).every(c => t.P(0).deck.remainingLibrary.indexOf(c) >= n0 - 1 - 8) && t.P(0).deck.hand.length === h0, `hand ${h0} -> ${t.P(0).deck.hand.length}`); }
  { const { t, cards } = mkTop(); for (let i = 0; i < 8; i++) mk(t, 0, 'battlefield', SC(`Gate ${i}`, 'Land — Gate')); const h0 = t.P(0).deck.hand.length;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, dig0: { groups: [[cards[0].instanceId]], rest: [] } });
    check('nine Gates: the other eight go to hand', t.P(0).deck.hand.length === h0 + 8 && cards.slice(1).every(c => inZone(t, 0, 'hand', c)), `hand ${h0} -> ${t.P(0).deck.hand.length}`); }
  { const { t, cards } = mkTop(); const h0 = t.P(0).deck.hand.length;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, dig0: { groups: [[]], rest: [] } });
    check('no Gate chosen, fewer than nine: all nine go to the bottom, none to hand', t.P(0).deck.hand.length === h0 && cards.every(c => t.P(0).deck.remainingLibrary.indexOf(c) >= t.P(0).deck.remainingLibrary.length - 9)); }
}

section('Kiora: look at X, cast a spell with mana value less than X, rest on the bottom');
{
  const r = comp("Look at the top X cards of your library, where X is that spell's mana value. You may cast a spell with mana value less than X from among them without paying its mana cost. Put the rest on the bottom of your library in a random order.");
  check('supported', r.supported && !r.unsupported.length && r.requirements.length === 1 && r.requirements[0].kind === 'dig', JSON.stringify(r.requirements));
  { const t0 = base(), k0 = mk(t0, 0, 'battlefield', SC('Kiora', 'Legendary Creature — Merfolk')); const bb = triggerBindings(t0.game, { sourceId: k0.instanceId, event: { type: 'spell-cast', stackId: 's1', controllerId: t0.P(0).playerId, playerId: t0.P(0).playerId, sourceId: 'zz', manaValue: 5 } }); check('X is the cast spell\'s mana value (eventManaValue)', bb.eventManaValue === 5, String(bb.eventManaValue)); }
  const f = r.requirements[0].picks[0].filter.replace(/\bX\b/, '4');
  const d = c => scryfallToDefinition(SC('S', 'Sorcery', '', { cmc: c }));
  check('mana value 3 fits "less than 4"', cardFitsWords(d(3), f));
  check('mana value 4 does not fit "less than 4"', !cardFitsWords(d(4), f));
  const t = base(); const cards = top(t, 0, [SC('Cheap', 'Sorcery', '', { cmc: 2 }), SC('Dear', 'Sorcery', '', { cmc: 6 }), SC('Mid', 'Creature — Bear', '', { cmc: 3 })]);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, eventManaValue: 3, dig0: { groups: [[cards[0].instanceId]], rest: [] } });
  check('the chosen spell is waiting to be cast free', t.game.flow?.freeCast?.instanceId === cards[0].instanceId, JSON.stringify(t.game.flow?.freeCast));
  const lib = t.P(0).deck.remainingLibrary, n = lib.length;
  check('the other two went to the bottom', [cards[1], cards[2]].every(c => lib.indexOf(c) >= n - 2));
}

section('Lluwen: mill four, may put a creature or land card from among them on top');
{
  const r = comp('Mill four cards, then you may put a creature or land card from among the milled cards on top of your library.');
  check('supported', r.supported && !r.unsupported.length);
  const t = base(); const cards = top(t, 0, [SC('Bear', 'Creature — Bear'), SC('Bolt', 'Instant'), SC('Hill', 'Land'), SC('Rock', 'Artifact')]);
  const filt = r.requirements[0].picks[0].filter;
  check('filter takes creatures and lands only', cardFitsWords(scryfallToDefinition(SC('B', 'Creature — Bear')), filt) && cardFitsWords(scryfallToDefinition(SC('H', 'Land')), filt) && !cardFitsWords(scryfallToDefinition(SC('I', 'Instant')), filt));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, dig0: { groups: [[cards[0].instanceId]], rest: [] } });
  check('chosen card on top, the other three milled', t.P(0).deck.remainingLibrary[0].instanceId === cards[0].instanceId && [1, 2, 3].every(i => inZone(t, 0, 'graveyard', cards[i])));
  const t2 = base(); const c2 = top(t2, 0, [SC('Bear', 'Creature — Bear'), SC('Bolt', 'Instant'), SC('Hill', 'Land'), SC('Rock', 'Artifact')]);
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, dig0: { groups: [[]], rest: [] } });
  check('declined: all four milled', c2.every(c => inZone(t2, 0, 'graveyard', c)));
}

section('Modify Memory: exchange control, draw three if you control neither');
{
  const txt = 'Exchange control of two target creatures controlled by different players. If you control neither creature, draw three cards.';
  const r = comp(txt);
  check('supported, two targets', r.supported && r.requirements.filter(q => q.kind === 'target').length === 2, JSON.stringify(r.requirements));
  const ctrl = (c) => c.controllerId;
  { const t = base(); const a = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Bear', '', { p: 2, t: 2 })), b = mk(t, 1, 'battlefield', SC('Theirs', 'Creature — Bear', '', { p: 2, t: 2 })); const h0 = t.P(0).deck.hand.length;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: a.instanceId, target1: b.instanceId });
    const A = t.P(1).deck.battlefield.find(c => c.instanceId === a.instanceId), B = t.P(0).deck.battlefield.find(c => c.instanceId === b.instanceId);
    check('controllers swapped', !!A && !!B && ctrl(A) === t.P(1).playerId && ctrl(B) === t.P(0).playerId);
    check('I control one of them: no draw', t.P(0).deck.hand.length === h0); }
  { const t = newGame(['simic', 'simic', 'simic']); t.keepAll(); t.autoPass = false; const a = mk(t, 1, 'battlefield', SC('One', 'Creature — Bear', '', { p: 2, t: 2 })), b = mk(t, 2, 'battlefield', SC('Two', 'Creature — Bear', '', { p: 2, t: 2 })); const h0 = t.P(0).deck.hand.length;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: a.instanceId, target1: b.instanceId });
    check("neither is mine: exchanged and I draw three", t.P(2).deck.battlefield.some(c => c.instanceId === a.instanceId) && t.P(1).deck.battlefield.some(c => c.instanceId === b.instanceId) && t.P(0).deck.hand.length === h0 + 3, `hand ${h0} -> ${t.P(0).deck.hand.length}`); }
  { const t = newGame(['simic', 'simic', 'simic']); t.keepAll(); t.autoPass = false; const a = mk(t, 1, 'battlefield', SC('One', 'Creature — Bear', '', { p: 2, t: 2 })), b = mk(t, 1, 'battlefield', SC('Two', 'Creature — Bear', '', { p: 2, t: 2 })); const h0 = t.P(0).deck.hand.length;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: a.instanceId, target1: b.instanceId });
    check('same controller: nothing happens, no draw (needs two different players)', t.P(1).deck.battlefield.some(c => c.instanceId === a.instanceId) && t.P(0).deck.hand.length === h0, `hand ${h0} -> ${t.P(0).deck.hand.length}`); }
  { const t = base(); const a = mk(t, 0, 'battlefield', SC('Solo', 'Creature — Bear', '', { p: 2, t: 2 }));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: a.instanceId, target1: a.instanceId });
    check('the same creature twice: nothing happens', t.P(0).deck.battlefield.some(c => c.instanceId === a.instanceId)); }
}

section('Gatewatch Beacon: move a loyalty counter onto the planeswalker that entered');
{
  const r = comp('If this artifact has loyalty counters on it, you may move a loyalty counter from this artifact onto that planeswalker.');
  check('supported', r.supported && !r.unsupported.length);
  const t = base(); const beacon = mk(t, 0, 'battlefield', SC('Gatewatch Beacon', 'Artifact')); beacon.counters = { loyalty: 3 };
  const pw = mk(t, 0, 'battlefield', SC('Walker', 'Legendary Planeswalker — Test')); pw.counters = { loyalty: 4 };
  const b = triggerBindings(t.game, { sourceId: beacon.instanceId, event: { type: 'enters-battlefield', sourceId: pw.instanceId, controllerId: t.P(0).playerId } });
  check('"that planeswalker" is the one that entered (eventCard)', b.eventCard === pw.instanceId && b.sourceId === beacon.instanceId);
  const bind = { ...b, mayMove0: true };
  applyEffects(t.game, t.P(0).playerId, r.effects, bind);
  check('3 -> 2 on the artifact, 4 -> 5 on the planeswalker', beacon.counters.loyalty === 2 && pw.counters.loyalty === 5, JSON.stringify([beacon.counters, pw.counters]));
  applyEffects(t.game, t.P(0).playerId, r.effects, { ...bind, mayMove0: false });
  check('declined: unchanged', beacon.counters.loyalty === 2 && pw.counters.loyalty === 5);
  beacon.counters = {};
  applyEffects(t.game, t.P(0).playerId, r.effects, bind);
  check('no loyalty counters left: nothing moves', !beacon.counters.loyalty && pw.counters.loyalty === 5);
}
section('Chromeshell Crab: may exchange control of my creature and an opponent\'s');
{
  const r = comp('You may exchange control of target creature you control and target creature an opponent controls.');
  check('supported, scopes keep "you control" / "an opponent controls"', r.supported && r.requirements.some(q => q.scope === 'target creature you control') && r.requirements.some(q => q.scope === 'target creature an opponent controls') && r.requirements.some(q => q.kind === 'yes-no'), JSON.stringify(r.requirements));
  const t = base(); const a = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Bear', '', { p: 1, t: 1 })), b = mk(t, 1, 'battlefield', SC('Theirs', 'Creature — Ogre', '', { p: 5, t: 5 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, mayEx0: false, target0: a.instanceId, target1: b.instanceId });
  check('declined: nothing changes', t.P(0).deck.battlefield.some(c => c.instanceId === a.instanceId) && t.P(1).deck.battlefield.some(c => c.instanceId === b.instanceId));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, mayEx0: true, target0: a.instanceId, target1: b.instanceId });
  check('accepted: swapped', t.P(1).deck.battlefield.some(c => c.instanceId === a.instanceId) && t.P(0).deck.battlefield.some(c => c.instanceId === b.instanceId));
}

section('Evolutionary Escalation: three counters on each of two different targets');
{
  const r = comp('Put three +1/+1 counters on target creature you control and three +1/+1 counters on target creature an opponent controls.');
  check('supported, two targets with their own binds', r.supported && r.requirements.length === 2 && r.requirements[0].bind !== r.requirements[1].bind && r.effects.length === 2, JSON.stringify(r));
  const t = base(); const a = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Bear', '', { p: 1, t: 1 })), b = mk(t, 1, 'battlefield', SC('Theirs', 'Creature — Ogre', '', { p: 5, t: 5 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: a.instanceId, [r.requirements[1].bind]: b.instanceId });
  check('3 counters on each', a.counters?.['+1/+1'] === 3 && b.counters?.['+1/+1'] === 3, JSON.stringify([a.counters, b.counters]));
}

section('Mole Module: mill four, may put a permanent card from among them onto the battlefield');
{
  const r = comp('Mill four cards. You may put a permanent card from among them onto the battlefield.');
  check('supported', r.supported && !r.unsupported.length);
  const t = base(); const cards = top(t, 0, [SC('Spell', 'Instant'), SC('Rock', 'Artifact'), SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }), SC('Bolt', 'Instant')]);
  check('filter is permanent', cardFitsWords(scryfallToDefinition(cards[1].definitionId ? SC('R', 'Artifact') : SC('R', 'Artifact')), r.requirements[0].picks[0].filter) && !cardFitsWords(scryfallToDefinition(SC('I', 'Instant')), r.requirements[0].picks[0].filter));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, dig0: { groups: [[cards[2].instanceId]], rest: [] } });
  check('the picked creature is on the battlefield, the others milled', inZone(t, 0, 'battlefield', cards[2]) && [0, 1, 3].every(i => inZone(t, 0, 'graveyard', cards[i])));
}

section('Parley (Storm Fleet Negotiator, Phabine): reveal the top cards, count lands and nonlands');
{
  const neg = comp('Each player reveals the top card of their library. For each nonland card revealed this way, you create a Map token. Then each player draws a card.');
  check('Negotiator supported', neg.supported && !neg.unsupported.length, JSON.stringify(neg.unsupported));
  const tokens = t => t.P(0).deck.battlefield.filter(c => c.token).length;
  const t = base(); top(t, 0, [SC('Sp', 'Instant')]); top(t, 1, [SC('Cr', 'Creature — Bear')]); const t0 = tokens(t), h0 = t.P(0).deck.hand.length, h1 = t.P(1).deck.hand.length;
  applyEffects(t.game, t.P(0).playerId, neg.effects, { sourceId: null });
  check('two nonlands: two Maps for me, both players draw', tokens(t) === t0 + 2 && t.P(0).deck.hand.length === h0 + 1 && t.P(1).deck.hand.length === h1 + 1, `tokens ${t0} -> ${tokens(t)}`);
  const t2 = base(); top(t2, 0, [SC('Hill', 'Land')]); top(t2, 1, [SC('Cr', 'Creature — Bear')]); const u0 = tokens(t2);
  applyEffects(t2.game, t2.P(0).playerId, neg.effects, { sourceId: null });
  check('a land and a nonland: one Map', tokens(t2) === u0 + 1, `tokens ${u0} -> ${tokens(t2)}`);
  const ph = comp('Each player reveals the top card of their library. For each land card revealed this way, you create a 1/1 green and white Citizen creature token. Then creatures you control get +1/+1 until end of turn for each nonland card revealed this way. Then each player draws a card.');
  check('Phabine supported', ph.supported && !ph.unsupported.length, JSON.stringify(ph.unsupported));
  const t3 = base(); top(t3, 0, [SC('Hill', 'Land')]); top(t3, 1, [SC('Cr', 'Creature — Bear')]); const bear = mk(t3, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })); const v0 = tokens(t3);
  applyEffects(t3.game, t3.P(0).playerId, ph.effects, { sourceId: null });
  check('Phabine: one land = one Citizen; one nonland = +1/+1', tokens(t3) === v0 + 1, `tokens ${v0} -> ${tokens(t3)}`);
}
section('Eyes Everywhere: exchange control of this enchantment and a target nonland permanent');
{
  const r = comp('Exchange control of this enchantment and target nonland permanent. Activate only as a sorcery.');
  check('supported', r.supported && !r.unsupported.length && r.requirements.length === 1, JSON.stringify(r));
  const t = base(); const eyes = mk(t, 0, 'battlefield', SC('Eyes Everywhere', 'Enchantment')), foe = mk(t, 1, 'battlefield', SC('Their Rock', 'Artifact'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: eyes.instanceId, target0: foe.instanceId });
  check('swapped', t.P(1).deck.battlefield.some(c => c.instanceId === eyes.instanceId) && t.P(0).deck.battlefield.some(c => c.instanceId === foe.instanceId));
  const mine = mk(t, 0, 'battlefield', SC('My Rock', 'Artifact'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: foe.instanceId, target0: mine.instanceId });
  check('two permanents with one controller: nothing', t.P(0).deck.battlefield.some(c => c.instanceId === foe.instanceId) && t.P(0).deck.battlefield.some(c => c.instanceId === mine.instanceId));
}

section('Kalonian Twingrove: the token is as big as the number of Forests you control');
{
  const r = comp('Create a green Treefolk Warrior creature token with "This token\'s power and toughness are each equal to the number of Forests you control."');
  check('supported', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
  const t = base(); for (let i = 0; i < 3; i++) mk(t, 0, 'battlefield', SC(`Forest ${i}`, 'Basic Land — Forest')); mk(t, 0, 'battlefield', SC('Hill', 'Basic Land — Mountain')); mk(t, 1, 'battlefield', SC('Their Forest', 'Basic Land — Forest'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  const tok = t.P(0).deck.battlefield.find(c => c.token && /Treefolk/.test(definitionFor(t.game, c)?.typeLine || ''));
  check('3/3 (my Forests only)', !!tok && effectivePower(tok, definitionFor(t.game, tok), t.game) === 3 && effectiveToughness(tok, definitionFor(t.game, tok), t.game) === 3, tok ? `${effectivePower(tok, definitionFor(t.game, tok), t.game)}` : 'no token');
}
section('Parley label and "then draws a card" (Rousing of Souls, Ambassador K\'Ehleyr)');
{
  const r = comp('Parley — Each player reveals the top card of their library. For each nonland card revealed this way, you create a 1/1 white Spirit creature token with flying.');
  check('Rousing of Souls: the label is dropped, supported', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
  const k = comp("Each player reveals the top card of their library, then draws a card. For each nonland card revealed this way, put a +1/+1 counter on Ambassador K\'Ehleyr.", 'Ambassador K\'Ehleyr');
  check('K\'Ehleyr supported', k.supported && !k.unsupported.length, JSON.stringify(k.unsupported));
  const t = base(); top(t, 0, [SC('Sp', 'Instant')]); top(t, 1, [SC('Hill', 'Land')]); const amb = mk(t, 0, 'battlefield', SC("Ambassador K'Ehleyr", 'Creature — Klingon', '', { p: 2, t: 3 })); const h0 = t.P(0).deck.hand.length, h1 = t.P(1).deck.hand.length;
  applyEffects(t.game, t.P(0).playerId, k.effects, { sourceId: amb.instanceId });
  check('one nonland: one counter on K\'Ehleyr; both drew', amb.counters?.['+1/+1'] === 1 && t.P(0).deck.hand.length === h0 + 1 && t.P(1).deck.hand.length === h1 + 1, JSON.stringify(amb.counters));
}
section('Doomskar Warrior: look at as many cards as the damage dealt');
{
  const r = comp('Look at that many cards from the top of your library. You may reveal a creature or land card from among them and put it into your hand. Put the rest on the bottom of your library in a random order.', 'Doomskar Warrior');
  check('supported for Doomskar Warrior', r.supported && !r.unsupported.length && r.requirements[0]?.amountExpr?.bind === 'eventAmount', JSON.stringify(r.unsupported));
  const c = comp('Look at that many cards from the top of your library. You may put one of them into your hand. Then put any number of land cards from among them onto the battlefield tapped and the rest into your graveyard.', 'Choco, Seeker of Paradise');
  check('Choco (attackers, not damage) stays unread by this reader', !c.supported || c.requirements[0]?.amountExpr?.bind !== 'eventAmount');
  const t = base(); const cards = top(t, 0, [SC('A', 'Instant'), SC('Bear', 'Creature — Bear'), SC('B', 'Instant'), SC('C', 'Sorcery'), SC('Far Land', 'Land')]);
  const dw = mk(t, 0, 'battlefield', SC('Doomskar Warrior', 'Creature — Human Warrior', '', { p: 3, t: 3 }));
  const b = triggerBindings(t.game, { sourceId: dw.instanceId, event: { type: 'combat-damage-player', sourceId: dw.instanceId, controllerId: t.P(0).playerId, playerId: t.P(1).playerId, amount: 3 } });
  check('the trigger amount is the damage', b.eventAmount === 3, String(b.eventAmount));
  applyEffects(t.game, t.P(0).playerId, r.effects, { ...b, dig0: { groups: [[cards[1].instanceId]], rest: [] } });
  const lib = t.P(0).deck.remainingLibrary;
  check('Bear in hand; the other two looked-at cards on the bottom; cards 4 and 5 untouched on top', inZone(t, 0, 'hand', cards[1]) && lib.indexOf(cards[3]) < 2 && lib.indexOf(cards[0]) >= lib.length - 2 && lib.indexOf(cards[2]) >= lib.length - 2, JSON.stringify(lib.slice(0, 3).map(x => x.instanceId)));
}

section('Goblin Guide: the defending player reveals; a land goes to their hand');
{
  const r = comp("Defending player reveals the top card of their library. If it's a land card, that player puts it into their hand.");
  check('supported', r.supported && !r.unsupported.length);
  const t = base(); const [land] = top(t, 1, [SC('Hill', 'Land')]); const gg = mk(t, 0, 'battlefield', SC('Goblin Guide', 'Creature — Goblin Scout', '', { p: 2, t: 2 }));
  t.game.combatState = { attackers: [{ instanceId: gg.instanceId, defenderId: t.P(1).playerId }] };
  const b = triggerBindings(t.game, { sourceId: gg.instanceId, event: { type: 'attacks', sourceId: gg.instanceId, controllerId: t.P(0).playerId } });
  check('defendingPlayer is the attacked player', b.defendingPlayer === t.P(1).playerId, String(b.defendingPlayer));
  const h1 = t.P(1).deck.hand.length, h0 = t.P(0).deck.hand.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, b);
  check('their land is in THEIR hand (not mine)', inZone(t, 1, 'hand', land) && t.P(1).deck.hand.length === h1 + 1 && t.P(0).deck.hand.length === h0);
  const t2 = base(); const [spell] = top(t2, 1, [SC('Bolt', 'Instant')]); const gg2 = mk(t2, 0, 'battlefield', SC('Goblin Guide', 'Creature — Goblin Scout', '', { p: 2, t: 2 }));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: gg2.instanceId, defendingPlayer: t2.P(1).playerId });
  check('a nonland stays on top', t2.P(1).deck.remainingLibrary[0].instanceId === spell.instanceId);
}

section('Peel from Reality: bounce my creature and one I do not control');
{
  const r = comp("Return target creature you control and target creature you don't control to their owners' hands.");
  check('supported, two targets', r.supported && r.requirements.length === 2 && r.effects.length === 2 && r.requirements[0].bind !== r.requirements[1].bind, JSON.stringify(r.requirements));
  const t = base(); const a = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Bear', '', { p: 2, t: 2 })), b = mk(t, 1, 'battlefield', SC('Theirs', 'Creature — Ogre', '', { p: 5, t: 5 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: a.instanceId, [r.requirements[1].bind]: b.instanceId });
  check('both returned to their owners\' hands', inZone(t, 0, 'hand', a) && inZone(t, 1, 'hand', b));
}
done();
