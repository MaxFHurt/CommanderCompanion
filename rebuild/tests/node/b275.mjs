// Phase 14 batch 58 (agent A): Herigast (may exile hand, then draw), Veteran Explorer (each player searches for basics),
// Kynaios and Tiro of Meletis (each player may put a land, opponents who did not draw).
//   node tests/node/b275.mjs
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
  const d = scryfallToDefinition(scry), id = `b275-def-${++uid}`;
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
const topLib = (t, i, cards) => { const l = lib(t, i); for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); l.splice(l.indexOf(c), 1); l.unshift(c); } };


const resolve = (t, r, b, answer, who = 0) => { gather(t, r, b, answer, who); applyEffects(t.game, t.P(who).playerId, r.effects, { onEvent: e => queueTriggers(t.game, e), ...b }); };
const LAND = n => SC(n, 'Basic Land — Forest'), BASIC = (n, ty) => SC(n, 'Basic Land — ' + ty);

section('Herigast: you may exile your hand; if you do, draw three');
{
  const HX = 'Emerge {6}{R}{R}\nWhen you cast this spell, you may exile your hand. If you do, draw three cards.\nFlying\nEach creature spell you cast has emerge. The emerge cost is equal to its mana cost.';
  const r = comp('You may exile your hand. If you do, draw three cards.', 'Herigast');
  check('wording compiles', r.supported, JSON.stringify(r.unsupported));
  for (const [ans, label] of [[true, 'yes'], [false, 'no']]) {
    const t = base(); for (let i = 0; i < 3; i++) mk(t, 0, 'hand', SC('H' + i, 'Sorcery')); for (let i = 0; i < 5; i++) mk(t, 0, 'library', SC('L' + i, 'Sorcery'));
    const ex0 = t.P(0).deck.exile.length, h0 = hand(t).length;
    const b = { sourceId: 'x' }; gather(t, r, b, d => ans);
    applyEffects(t.game, t.P(0).playerId, r.effects, { onEvent: e => queueTriggers(t.game, e), ...b });
    if (ans) check('yes: hand exiled, three drawn', t.P(0).deck.exile.length === ex0 + h0 && hand(t).length === 3, `${hand(t).length} / exile ${t.P(0).deck.exile.length - ex0}`);
    else check('no: nothing exiled, nothing drawn', t.P(0).deck.exile.length === ex0 && hand(t).length === h0, String(hand(t).length));
  }
  { const a = analyzeDefinitionSupport(scryfallToDefinition(SC('Herigast, Erupting Nullkite', 'Legendary Creature — Eldrazi Dragon', HX, { p: 9, t: 9, cost: '{9}' })));
    check('Herigast: the cast trigger is supported (the emerge-granting static is not, so the card stays by hand)', a.triggers.length === 1 && a.triggers[0].supported && a.triggers[0].fires, JSON.stringify(a.triggers.map(x => x.unsupported))); }
}

section('Veteran Explorer: each player may search for up to two basics, all enter, all shuffle');
{
  const VE = 'When this creature dies, each player may search their library for up to two basic land cards, put them onto the battlefield, then shuffle.';
  const r = comp('Each player may search their library for up to two basic land cards, put them onto the battlefield, then shuffle.', 'Veteran Explorer');
  check('Veteran Explorer card is automatic', auto('Veteran Explorer', 'Creature — Human Soldier', VE, { p: 1, t: 1, cost: '{B}' }));
  check('wording compiles', r.supported, JSON.stringify(r.unsupported));
  check('a non-basic search stays by hand', !comp('Each player may search their library for up to two land cards, put them onto the battlefield, then shuffle.').supported);
  const t = base(3);
  const f1 = mk(t, 0, 'library', BASIC('F1', 'Forest')), f2 = mk(t, 0, 'library', BASIC('F2', 'Forest')), f3 = mk(t, 0, 'library', BASIC('F3', 'Forest')), spell = mk(t, 0, 'library', SC('NotLand', 'Sorcery'));
  const i1 = mk(t, 1, 'library', BASIC('I1', 'Island')), i2 = mk(t, 1, 'library', BASIC('I2', 'Island'));
  mk(t, 2, 'library', SC('P2 spell', 'Sorcery'));
  t.P(2).deck.remainingLibrary = t.P(2).deck.remainingLibrary.filter(c => !/Basic/.test(definitionFor(t.game, c)?.typeLine || ''));   // player 2 has no basic land to find
  const asked = [];
  const b = { sourceId: 'x' };
  gather(t, r, b, d => { asked.push(d.playerId); const ids = (d.options || []).map(o => o.id); check('only basic lands offered', (d.options || []).length > 0 && !/NotLand/.test(JSON.stringify(d.options)), JSON.stringify(d.options).slice(0, 100)); return d.playerId === t.P(0).playerId ? ids.slice(0, 3) : ids.slice(0, 1); });
  check('asked players 0 and 1 only (player 2 has no basic)', JSON.stringify(asked) === JSON.stringify([t.P(0).playerId, t.P(1).playerId]), JSON.stringify(asked));
  applyEffects(t.game, t.P(0).playerId, r.effects, { onEvent: e => queueTriggers(t.game, e), ...b });
  check('me: at most two lands entered even though three were picked', bf(t, 0).filter(c => [f1, f2, f3].includes(c)).length === 2, String(bf(t, 0).length));
  check('them: one chosen basic entered under their control', bf(t, 1).length === 1 && bf(t, 1)[0].controllerId !== t.P(0).playerId, String(bf(t, 1).length));
  check('third player unchanged', bf(t, 2).length === 0);
  check('non-basic never moved', lib(t, 0).includes(spell));
  // negative: everyone declines
  const t2 = base(2); mk(t2, 0, 'library', BASIC('F', 'Forest')); mk(t2, 1, 'library', BASIC('I', 'Island'));
  const b2 = { sourceId: 'x' }; gather(t2, r, b2, d => []);
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { ...b2 });
  check('everyone declines: no lands', bf(t2, 0).length === 0 && bf(t2, 1).length === 0);
}

section('Kynaios and Tiro: draw, each player may put a land, opponents who did not draw');
{
  const KT = 'At the beginning of your end step, draw a card. Each player may put a land card from their hand onto the battlefield, then each opponent who didn\'t draws a card.';
  const r = comp('Draw a card. Each player may put a land card from their hand onto the battlefield, then each opponent who didn\'t draws a card.', 'Kynaios');
  check('Kynaios card is automatic', auto('Kynaios and Tiro of Meletis', 'Legendary Creature — Human Soldier', 'Flash\nTrample\n' + KT, { p: 4, t: 4, cost: '{R}{G}{W}{U}' }));
  check('wording compiles', r.supported, JSON.stringify(r.unsupported));
  const t = base(3);
  const myLand = mk(t, 0, 'hand', LAND('My Forest')), oLand = mk(t, 1, 'hand', LAND('Opp Forest')); mk(t, 2, 'hand', SC('P2 Bolt', 'Sorcery'));
  for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) mk(t, i, 'library', SC(`L${i}${k}`, 'Sorcery'));
  const h = [0, 1, 2].map(i => hand(t, i).length);
  const b = { sourceId: 'x' };
  gather(t, r, b, d => (d.options || []).find(o => /My Forest|Opp Forest/.test(JSON.stringify(o)))?.id ?? null);
  applyEffects(t.game, t.P(0).playerId, r.effects, { onEvent: e => queueTriggers(t.game, e), ...b });
  check('my land entered, I drew one (net: -land +draw)', bf(t, 0).includes(myLand) && hand(t, 0).length === h[0], `${h[0]} -> ${hand(t, 0).length}`);
  check('opponent who put a land does not draw', bf(t, 1).includes(oLand) && hand(t, 1).length === h[1] - 1, `${h[1]} -> ${hand(t, 1).length}`);
  check('opponent who did not put a land draws a card', hand(t, 2).length === h[2] + 1, `${h[2]} -> ${hand(t, 2).length}`);
  // negative: I put none -> I still do not draw extra from "who didn't" (only opponents)
  const t2 = base(2); mk(t2, 0, 'hand', LAND('My Forest')); for (let k = 0; k < 4; k++) { mk(t2, 0, 'library', SC('A' + k, 'Sorcery')); mk(t2, 1, 'library', SC('B' + k, 'Sorcery')); }
  const h20 = hand(t2, 0).length, h21 = hand(t2, 1).length, b2 = { sourceId: 'x' };
  gather(t2, r, b2, d => null);
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { ...b2 });
  check('nobody puts a land: I draw one, the opponent draws one', hand(t2, 0).length === h20 + 1 && hand(t2, 1).length === h21 + 1, `${hand(t2, 0).length}/${hand(t2, 1).length}`);
  // the card I draw first can be the land I put
  const t3 = base(2); for (let k = 0; k < 3; k++) mk(t3, 1, 'library', SC('B' + k, 'Sorcery'));
  topLib(t3, 0, [LAND('Drawn Forest'), SC('X', 'Sorcery')]);
  const b3 = { sourceId: 'x' }; const offered = [];
  gather(t3, r, b3, d => { offered.push(JSON.stringify(d.options)); return (d.options || []).find(o => /Drawn Forest/.test(JSON.stringify(o)))?.id ?? null; });
  applyEffects(t3.game, t3.P(0).playerId, r.effects, { ...b3 });
  check('the land I draw is offered and enters', bf(t3, 0).some(c => /Drawn Forest/.test(definitionFor(t3.game, c)?.name || '')), offered.join('|').slice(0, 120));
}

done();
