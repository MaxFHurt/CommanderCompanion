// Phase 14 batch 61 (agent C): Chandra Bold Pyromancer (damage to a player and what they control), Soul Conduit / Axis of Mortality
// (two target players exchange life totals), Wand of Vertebrae (shuffle graveyard cards in), Tel-Jilad Stylus (own permanent to the bottom),
// Noble Benefactor / Boldwyr Heavyweights (each player / opponent may search, only searchers shuffle).
//   node tests/node/b286.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, definitionFor } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings, castText } from '../../src/game/ops.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { gatherRequirements } from '../../src/game/requirements.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.mv ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b286-def-${++uid}`;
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
const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
const apply = (t, r, bindings = {}, who = 0) => applyEffects(t.game, t.P(who).playerId, r.effects, { sourceId: null, onEvent: e => queueTriggers(t.game, e), ...bindings });
const bf = (t, i = 0) => t.P(i).deck.battlefield, gy = (t, i = 0) => t.P(i).deck.graveyard, hand = (t, i = 0) => t.P(i).deck.hand, lib = (t, i = 0) => t.P(i).deck.remainingLibrary;
const CRE = (name, p = 2, tt = 2, x = {}) => SC(name, 'Creature — Bear', '', { p, t: tt, ...x });
const auto = (name, type, text, x = {}) => { const d = scryfallToDefinition(SC(name, type, text, x)); const r = analyzeDefinitionSupport(/Instant|Sorcery/i.test(type) ? { ...d, oracleText: castText(d.oracleText) } : d); const spell = /Instant|Sorcery/i.test(type); return !r.unsupported.filter(u => !(spell && u.startsWith('Static: ')) && !/^Static: (?:Enchant |Plainswalk|Morph )/.test(u)).length; };
const pendingFor = (t, src) => { const rows = (t.game.pendingTriggers || []).filter(r => r.sourceId === src.instanceId); t.game.pendingTriggers = []; return rows; };
const play = (t, src, event) => { queueTriggers(t.game, event); return pendingFor(t, src).map(row => ({ row, b: { ...triggerBindings(t.game, row), sourceId: src.instanceId }, r: comp(row.effectText || row.abilityText, row.sourceName || 'Test Card') })); };
const gather = (t, r, b, answer, who = 0, source = null) => { const seen = []; gatherRequirements(t.game, { player: t.P(who), sourceName: 'Test Card', cancellable: false, source }, r.requirements, b, (k, f) => { const d = f(); seen.push(d); return answer(d, seen.length - 1); }); return seen; };



const LAND = n => SC(n, 'Basic Land — Forest');
const topLib = (t, i, cards) => { const l = lib(t, i); for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); l.splice(l.indexOf(c), 1); l.unshift(c); } };

section('Chandra, Bold Pyromancer: 10 damage to target player and each creature and planeswalker they control');
{
  const txt = 'Chandra deals 3 damage to target player and each creature and planeswalker they control.';
  const r = comp(txt, 'Chandra, Bold Pyromancer');
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  check('a different source name stays by hand', !comp(txt, 'Somebody Else').supported);
  check('"target player and each creature" (not theirs) stays by hand', !comp('Chandra deals 3 damage to target player and each creature.', 'Chandra, Bold Pyromancer').supported);
  const t = base();
  const mine = mk(t, 0, 'battlefield', CRE('Mine', 2, 5)), their = mk(t, 1, 'battlefield', CRE('Theirs', 2, 3)), their2 = mk(t, 1, 'battlefield', CRE('Theirs big', 2, 5));
  const pw = mk(t, 1, 'battlefield', SC('Their PW', 'Planeswalker — Test', '', { loyalty: 5 })); pw.counters = { ...(pw.counters || {}), loyalty: 5 };
  const life1 = t.P(1).life, life0 = t.P(0).life;
  const b = { sourceId: 'x' };
  const seen = gather(t, r, b, d => t.P(1).playerId);
  check('asks for a target player', seen.length === 1, JSON.stringify(seen.map(d => d.kind || d.title)));
  apply(t, r, b);
  check('target player lost 3 life', t.P(1).life === life1 - 3, `${life1} -> ${t.P(1).life}`);
  check('their 3-toughness creature died', !bf(t, 1).includes(their) && gy(t, 1).includes(their), String(bf(t, 1).length));
  check('their 5-toughness creature survives with 3 damage', bf(t, 1).includes(their2) && their2.damageMarked === 3, String(their2.damageMarked));
  check('their planeswalker took 3 damage', (pw.counters?.loyalty ?? 5) === 2 || !bf(t, 1).includes(pw), JSON.stringify(pw.counters));
  check('my creature and life untouched', bf(t, 0).includes(mine) && !mine.damageMarked && t.P(0).life === life0);
}

section('Soul Conduit / Axis of Mortality: two target players exchange life totals');
{
  const r = comp('Two target players exchange life totals.', 'Soul Conduit');
  check('Soul Conduit wording compiles', r.supported, JSON.stringify(r.unsupported));
  const t = base(3); t.P(0).life = 40; t.P(1).life = 7; t.P(2).life = 20;
  const b = { sourceId: 'x' }; const picks = [t.P(1).playerId, t.P(2).playerId]; let n = 0;
  const seen = gather(t, r, b, d => { if (n === 1) check('second pick cannot be the first player', !(d.options || []).some(o => o.id === picks[0]), JSON.stringify((d.options || []).map(o => o.id))); return picks[n++]; });
  check('two player questions', seen.length === 2, String(seen.length));
  apply(t, r, b);
  check('players 1 and 2 swapped; I did not', t.P(1).life === 20 && t.P(2).life === 7 && t.P(0).life === 40, `${t.P(0).life}/${t.P(1).life}/${t.P(2).life}`);
  // I can be one of the two
  const t2 = base(2); t2.P(0).life = 3; t2.P(1).life = 30; const b2 = { sourceId: 'x' };
  gather(t2, r, b2, d => (n++ % 2 ? t2.P(1).playerId : t2.P(0).playerId)); b2.b171Cp0 = t2.P(0).playerId; b2.b171Cp1 = t2.P(1).playerId;
  apply(t2, r, b2);
  check('I can swap with an opponent', t2.P(0).life === 30 && t2.P(1).life === 3, `${t2.P(0).life}/${t2.P(1).life}`);
  // negative: the same player twice does nothing
  const t3 = base(2); t3.P(0).life = 3; t3.P(1).life = 30;
  apply(t3, r, { b171Cp0: t3.P(1).playerId, b171Cp1: t3.P(1).playerId });
  check('the same player twice: nothing happens', t3.P(0).life === 3 && t3.P(1).life === 30);
  // Axis: may
  const ra = comp('You may have two target players exchange life totals.', 'Axis of Mortality');
  check('Axis wording compiles', ra.supported, JSON.stringify(ra.unsupported));
  for (const yes of [true, false]) {
    const ta = base(2); ta.P(0).life = 3; ta.P(1).life = 30; const ba = { sourceId: 'x' };
    gather(ta, ra, ba, d => (d.kind === 'yes-no' || /Have two/.test(JSON.stringify(d.title || d.prompt || '')) ? yes : (d.options || [])[0]?.id));
    ba.b171Cp0 = ta.P(0).playerId; ba.b171Cp1 = ta.P(1).playerId; ba.b171Cmay = yes;
    apply(ta, ra, ba);
    check(`Axis ${yes ? 'yes: swapped' : 'no: unchanged'}`, yes ? (ta.P(0).life === 30 && ta.P(1).life === 3) : (ta.P(0).life === 3 && ta.P(1).life === 30), `${ta.P(0).life}/${ta.P(1).life}`);
  }
}

section('Wand of Vertebrae: shuffle up to five target cards from your graveyard into your library');
{
  const r = comp('Shuffle up to five target cards from your graveyard into your library.', 'Wand of Vertebrae');
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  const t = base(); const g = [1, 2, 3].map(i => mk(t, 0, 'graveyard', SC('G' + i, 'Sorcery'))); const opp = mk(t, 1, 'graveyard', SC('OppG', 'Sorcery'));
  const l0 = lib(t, 0).length;
  const b = { sourceId: 'x' }; gather(t, r, b, d => (d.options || []).slice(0, 2).map(o => o.id));
  apply(t, r, b);
  check('two cards moved into my library', lib(t, 0).length === l0 + 2 && gy(t, 0).length === 1 && g.filter(c => lib(t, 0).includes(c)).length === 2, `${l0} -> ${lib(t, 0).length}, gy ${gy(t, 0).length}`);
  check("the opponent's graveyard is untouched", gy(t, 1).includes(opp));
  const t2 = base(); mk(t2, 0, 'graveyard', SC('G', 'Sorcery')); const l2 = lib(t2, 0).length; const b2 = { sourceId: 'x' }; gather(t2, r, b2, d => []);
  apply(t2, r, b2);
  check('choosing none moves nothing', lib(t2, 0).length === l2 && gy(t2, 0).length === 1);
}

section('Tel-Jilad Stylus: put target permanent you own on the bottom of your library');
{
  const r = comp('Put target permanent you own on the bottom of your library.', 'Tel-Jilad Stylus');
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  const t = base(); const mine = mk(t, 0, 'battlefield', CRE('Mine')), stolen = mk(t, 1, 'battlefield', CRE('Theirs')); stolen.controllerId = t.P(0).playerId;
  const stolenMine = mk(t, 0, 'battlefield', CRE('Mine stolen')); stolenMine.controllerId = t.P(1).playerId;
  const b = { sourceId: 'x' }; const seen = gather(t, r, b, d => d.options?.[0]?.id);
  const ids = (seen[0].options || []).map(o => o.id);
  check('offered: permanents I own (even if controlled by someone else), not what I merely control', ids.includes(mine.instanceId) && ids.includes(stolenMine.instanceId) && !ids.includes(stolen.instanceId), JSON.stringify(ids));
  b.target0 = mine.instanceId; apply(t, r, b);
  check('my permanent is the bottom card of my library', lib(t, 0)[lib(t, 0).length - 1] === mine && !bf(t, 0).includes(mine));
}

section('Noble Benefactor / Boldwyr Heavyweights: each player / each opponent may search; only searchers shuffle');
{
  const NB = 'Each player may search their library for a card and put that card into their hand. Then each player who searched their library this way shuffles.';
  const BH = 'Each opponent may search their library for a creature card and put it onto the battlefield. Then each player who searched their library this way shuffles.';
  const rN = comp(NB, 'Noble Benefactor'), rB = comp(BH, 'Boldwyr Heavyweights');
  check('Noble Benefactor compiles', rN.supported, JSON.stringify(rN.unsupported));
  check('Boldwyr compiles', rB.supported, JSON.stringify(rB.unsupported));
  check('Noble Benefactor card is automatic', auto('Noble Benefactor', 'Creature — Spirit', 'When this creature dies, ' + NB.charAt(0).toLowerCase() + NB.slice(1), { p: 1, t: 1, cost: '{2}{W}' }));
  check('a "may" search for a card with a condition stays by hand', !comp('Each player may search their library for a card with mana value 3 or less and put that card into their hand. Then each player who searched their library this way shuffles.').supported);
  // Noble Benefactor
  const t = base(2); const w0 = mk(t, 0, 'library', SC('Wish0', 'Sorcery')), w1 = mk(t, 1, 'library', SC('Wish1', 'Sorcery'));
  const h0 = hand(t, 0).length, h1 = hand(t, 1).length; const asked = [];
  const b = { sourceId: 'x' }; gather(t, rN, b, d => { asked.push(d.playerId); return d.playerId === t.P(0).playerId ? w0.instanceId : w1.instanceId; });
  apply(t, rN, b);
  check('both asked (me first) and both got the chosen card', asked[0] === t.P(0).playerId && asked.length === 2 && hand(t, 0).includes(w0) && hand(t, 1).includes(w1) && hand(t, 0).length === h0 + 1 && hand(t, 1).length === h1 + 1, JSON.stringify(asked));
  // an opponent who declines keeps their library order (not shuffled) and gets nothing
  const t2 = base(2); const x0 = mk(t2, 0, 'library', SC('X0', 'Sorcery')); topLib(t2, 1, [SC('T1', 'Sorcery'), SC('T2', 'Sorcery'), SC('T3', 'Sorcery')]);
  const order = lib(t2, 1).map(c => c.instanceId).join(), h2 = hand(t2, 1).length; const b2 = { sourceId: 'x' };
  gather(t2, rN, b2, d => (d.playerId === t2.P(0).playerId ? x0.instanceId : null));
  apply(t2, rN, b2);
  check('I took mine; the decliner took nothing and was not shuffled', hand(t2, 0).includes(x0) && hand(t2, 1).length === h2 && lib(t2, 1).map(c => c.instanceId).join() === order);
  // Boldwyr: only opponents, only creature cards, enters under their control
  const t3 = base(3); const cre1 = mk(t3, 1, 'library', CRE('Opp1 Bear')), spell1 = mk(t3, 1, 'library', SC('Opp1 Spell', 'Sorcery')), cre0 = mk(t3, 0, 'library', CRE('My Bear'));
  mk(t3, 2, 'library', SC('Opp2 only spells', 'Sorcery')); t3.P(2).deck.remainingLibrary = t3.P(2).deck.remainingLibrary.filter(c => !/Creature/.test(definitionFor(t3.game, c)?.typeLine || ''));
  const asked3 = []; const b3 = { sourceId: 'x' };
  gather(t3, rB, b3, d => { asked3.push(d.playerId); check('only creature cards offered', (d.options || []).length > 0 && !/Spell|spells/.test(JSON.stringify(d.options)), JSON.stringify(d.options).slice(0, 120)); return d.options[0].id; });
  apply(t3, rB, b3);
  check('I am not asked; the opponent with a creature is', JSON.stringify(asked3) === JSON.stringify([t3.P(1).playerId]), JSON.stringify(asked3));
  check("the opponent's creature entered under their control; mine stayed in my library", bf(t3, 1).includes(cre1) && cre1.controllerId === t3.P(1).playerId && lib(t3, 0).includes(cre0) && bf(t3, 0).length === 0);
}

done();
