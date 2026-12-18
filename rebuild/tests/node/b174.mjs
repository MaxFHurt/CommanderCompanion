// Phase 14 batch 24 (agent B): popular by-hand cards, effects-b134B.js. Each wording is played through the real engine.   node tests/node/b174.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(24);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { triggerBindings } from '../../src/game/ops.js';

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
  const b = triggerBindings(t.game, { sourceId: beacon.instanceId, event: { type: 'entered', cardId: pw.instanceId, sourceId: pw.instanceId, controllerId: t.P(0).playerId } });
  const bind = { sourceId: beacon.instanceId, eventCard: pw.instanceId, mayMove0: true };
  applyEffects(t.game, t.P(0).playerId, r.effects, bind);
  check('3 -> 2 on the artifact, 4 -> 5 on the planeswalker', beacon.counters.loyalty === 2 && pw.counters.loyalty === 5, JSON.stringify([beacon.counters, pw.counters]));
  applyEffects(t.game, t.P(0).playerId, r.effects, { ...bind, mayMove0: false });
  check('declined: unchanged', beacon.counters.loyalty === 2 && pw.counters.loyalty === 5);
  beacon.counters = {};
  applyEffects(t.game, t.P(0).playerId, r.effects, bind);
  check('no loyalty counters left: nothing moves', !beacon.counters.loyalty && pw.counters.loyalty === 5);
}
done();
