// Phase 14 batch 60 (agent B): Angrath -8 (each opponent loses life = their graveyard), Ajani Goldmane -6 (Avatar = life total),
// Bond of Insight (mill, return milled instants/sorceries, exile itself), Kolodin (a Mount that enters becomes saddled).   node tests/node/b282.mjs
// (harness copied from b280)
// was: Phase 14 batch 59 (agent C): Madame Null (pay life equal to its power), Martha Jones (typed sacrifice trigger + two creatures unblockable),
// Mabel (legendary Equipment token), Unseal the Necropolis (milled cards can be returned), The Destined Black Mage ("it deals … instead"),
// Red Hulk (counter, then damage equal to its counters).   node tests/node/b280.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(282);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, definitionFor, moveCard } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings, castText } from '../../src/game/ops.js';
import { settle as flowSettle } from '../../src/game/flow.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { gatherRequirements } from '../../src/game/requirements.js';
import { attach } from '../../src/game/attachments.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b282-def-${++uid}`;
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
const ON = t => e => queueTriggers(t.game, e);
const apply = (t, r, bindings = {}, who = 0) => applyEffects(t.game, t.P(who).playerId, r.effects, { sourceId: null, onEvent: ON(t), ...bindings });
const bf = (t, i = 0) => t.P(i).deck.battlefield, gy = (t, i = 0) => t.P(i).deck.graveyard, hand = (t, i = 0) => t.P(i).deck.hand;
const ctr = (c, k = '+1/+1') => Number(c.counters?.[k] || 0);
const auto = d => { const open = (d.options || []).filter(o => !o.disabled); return d.kind === 'choose-many' ? open.slice(0, d.min || 0).map(o => o.id) : d.kind === 'confirm' ? true : d.kind === 'number' ? (d.min || 0) : open[0]?.id; };
function settle(t, picks = []) {
  for (let guard = 0; guard < 40; guard++) {
    t.passAll();
    const d = t.decision();
    if (!d) break;
    const hit = picks.find(([k]) => (typeof k === 'function' ? k(d) : String(d.key).includes(k)));
    let v = hit ? hit[1] : undefined;
    if (typeof v === 'function') v = v(d);
    if (v === undefined) v = auto(d);
    const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false });
    if (!r.ok) throw new Error(`answer ${d.key}: ${r.error}`);
  }
}
const autoOf = (name, type, text, x = {}) => { const d = scryfallToDefinition(SC(name, type, text, x)); const spell = /Instant|Sorcery/i.test(type); const r = analyzeDefinitionSupport(spell ? { ...d, oracleText: castText(d.oracleText) } : d); return !r.unsupported.filter(u => !(spell && u.startsWith('Static: '))).length; };
const gather = (t, r, b, answer, who = 0) => { const seen = []; gatherRequirements(t.game, { player: t.P(who), sourceName: 'Test Card', cancellable: false, source: null }, r.requirements, b, (k, f) => { const d = f(); seen.push(d); return answer(d, seen.length - 1); }); return seen; };


const ANG = 'Each opponent loses life equal to the number of cards in their graveyard.';
const AJANI = 'Create a white Avatar creature token. It has "This token\'s power and toughness are each equal to your life total."';
const BOND = 'Each player mills four cards. Return up to two instant and/or sorcery cards from your graveyard to your hand. Exile Bond of Insight.';
const KOL = 'Whenever a Mount you control enters, it becomes saddled until end of turn.';

section('the cards are automatic');
check('Angrath -8 text compiles', comp(ANG).supported && comp(ANG).effects[0].kind === 'b170B-opp-gy-life');
check('Ajani -6 text compiles', comp(AJANI).supported);
check('Bond of Insight compiles', comp(BOND, 'Bond of Insight').supported && comp(BOND, 'Bond of Insight').effects.length === 3);
check('Kolodin trigger compiles', comp('it becomes saddled until end of turn.').supported);
check('Bond of Insight card is automatic', autoOf('Bond of Insight', 'Sorcery', BOND, { cost: '{3}{U}' }));
check('near miss: Bond naming another card stays by hand', !comp(BOND, 'Some Other Spell').supported);
check('near miss: "each player loses life … their graveyard" stays by hand', !comp('Each player loses life equal to the number of cards in their graveyard.').supported || comp('Each player loses life equal to the number of cards in their graveyard.').effects[0]?.kind !== 'b170B-opp-gy-life');

section('Angrath: each opponent loses life equal to their OWN graveyard');
{
  const t = base(); const r = comp(ANG);
  for (let i = 0; i < 3; i++) mk(t, 1, 'graveyard', SC('G' + i, 'Creature — Bear', '', { p: 1, t: 1 }));
  for (let i = 0; i < 7; i++) mk(t, 0, 'graveyard', SC('M' + i, 'Creature — Bear', '', { p: 1, t: 1 }));
  const l0 = t.P(0).life, l1 = t.P(1).life;
  apply(t, r);
  check('the opponent loses 3 (their graveyard)', t.P(1).life === l1 - 3, `${l1} -> ${t.P(1).life}`);
  check('I lose nothing (my graveyard of 7 is not counted)', t.P(0).life === l0, `${l0} -> ${t.P(0).life}`);
}
{
  const t = newGame(['simic', 'simic', 'simic']); t.keepAll();
  for (let i = 0; i < 2; i++) mk(t, 1, 'graveyard', SC('G' + i, 'Creature — Bear', '', { p: 1, t: 1 }));
  for (let i = 0; i < 5; i++) mk(t, 2, 'graveyard', SC('H' + i, 'Creature — Bear', '', { p: 1, t: 1 }));
  const a = t.P(1).life, b = t.P(2).life; apply(t, comp(ANG));
  check('three players: each opponent loses their own count (2 and 5)', t.P(1).life === a - 2 && t.P(2).life === b - 5, `${a - t.P(1).life} ${b - t.P(2).life}`);
}
{
  const t = base(); const l1 = t.P(1).life; apply(t, comp(ANG));
  check('empty graveyard: no loss', t.P(1).life === l1);
}

section("Ajani Goldmane: the Avatar's size is its controller's life total");
{
  const t = base(); const r = comp(AJANI);
  apply(t, r);
  const av = bf(t).find(c => /Avatar/.test(definitionFor(t.game, c)?.typeLine || ''));
  check('an Avatar token exists', !!av);
  const L = t.P(0).life;
  check('size = life total', av && effectivePower(av, definitionFor(t.game, av), t.game) === L && effectiveToughness(av, definitionFor(t.game, av), t.game) === L, `${av && effectivePower(av, definitionFor(t.game, av), t.game)}/${av && effectiveToughness(av, definitionFor(t.game, av), t.game)} life ${L}`);
  t.P(0).life = 12;
  check('follows the life total (12)', effectivePower(av, definitionFor(t.game, av), t.game) === 12 && effectiveToughness(av, definitionFor(t.game, av), t.game) === 12);
  const opp = t.P(1); const av2 = av;
  check("it is white and a creature", /Creature/.test(definitionFor(t.game, av2)?.typeLine || '') && (definitionFor(t.game, av2)?.colors || []).includes('W'));
}

section('Bond of Insight: each player mills 4, up to two milled/old instants-or-sorceries come back, the spell is exiled');
{
  const t = base();
  const mine = ['A', 'B', 'C', 'D', 'E'].map((n, i) => mk(t, 0, 'library', SC('Mine ' + n, i === 1 ? 'Creature — Bear' : (i % 2 ? 'Sorcery' : 'Instant'), '', { p: 1, t: 1 })));
  const lib0 = t.P(0).deck.remainingLibrary; for (const c of mine.slice().reverse()) { lib0.splice(lib0.indexOf(c), 1); lib0.unshift(c); }   // A B C D milled, E under
  const old = mk(t, 0, 'graveyard', SC('Old Spell', 'Instant', '', { p: null, t: null }));
  const theirs = ['X', 'Y', 'Z', 'W'].map(n => mk(t, 1, 'library', SC('Theirs ' + n, 'Instant', '')));
  const lib1 = t.P(1).deck.remainingLibrary; for (const c of theirs.slice().reverse()) { lib1.splice(lib1.indexOf(c), 1); lib1.unshift(c); }
  const r = comp(BOND, 'Bond of Insight');
  const seen = gather(t, r, {}, d => d.kind === 'choose-many' ? [mine[0].instanceId, mine[2].instanceId] : auto(d));
  const offered = (seen[0]?.options || []).map(o => o.id);
  check('milled instants/sorceries and the old one are offered; the milled creature, the fifth card and their cards are not', [mine[0], mine[2], mine[3], old].every(c => offered.includes(c.instanceId)) && !offered.includes(mine[1].instanceId) && !offered.includes(mine[4].instanceId) && !theirs.some(c => offered.includes(c.instanceId)), JSON.stringify(offered.length));
  check('up to two', seen[0]?.max === 2 && !seen[0]?.min, `${seen[0]?.min}-${seen[0]?.max}`);
  const h0 = hand(t).length, b = { sourceId: 'nobody' };
  gather(t, r, b, d => d.kind === 'choose-many' ? [mine[0].instanceId, mine[2].instanceId] : auto(d));
  apply(t, r, b);
  check('both players milled four', gy(t, 1).length === 4 && gy(t, 0).filter(c => mine.includes(c)).length === 2, `${gy(t, 1).length} ${gy(t, 0).length}`);
  check('the two chosen milled cards are in my hand', hand(t).length === h0 + 2 && hand(t).some(c => c.instanceId === mine[0].instanceId) && hand(t).some(c => c.instanceId === mine[2].instanceId), `${hand(t).length - h0}`);
  check('the opponent returns nothing', hand(t, 1).length === 0);
  check('the spell is marked to exile itself', t.game.spellExileSelf === 'nobody', String(t.game.spellExileSelf));
}

section('Kolodin: the Mount that entered becomes saddled; a non-Mount does not trigger');
{
  const t = base();
  const kol = mk(t, 0, 'battlefield', SC('Kolodin, Triumph Caster', 'Legendary Creature — Human Artificer', KOL, { p: 3, t: 3 }));
  const mount = mk(t, 0, 'hand', SC('Test Horse', 'Creature — Mount', '', { p: 2, t: 2 }));
  const bear = mk(t, 0, 'hand', SC('Test Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  moveCard(t.game, mount.instanceId, 'battlefield', { onEvent: ON(t) });
  flowSettle(t.game); settle(t);
  const m2 = bf(t).find(c => c.instanceId === mount.instanceId);
  check('the Mount is saddled this turn', m2?.saddledTurn === t.game.turnNumber, String(m2?.saddledTurn));
  moveCard(t.game, bear.instanceId, 'battlefield', { onEvent: ON(t) });
  flowSettle(t.game); settle(t);
  const b2 = bf(t).find(c => c.instanceId === bear.instanceId);
  check('a Bear is not saddled', b2 && b2.saddledTurn !== t.game.turnNumber);
  check('Kolodin is not saddled', kol.saddledTurn !== t.game.turnNumber);
  moveCard(t.game, mount.instanceId, 'hand', { onEvent: ON(t) });
  const opp = mk(t, 1, 'hand', SC('Their Horse', 'Creature — Mount', '', { p: 2, t: 2 }));
  moveCard(t.game, opp.instanceId, "battlefield", { onEvent: ON(t) }); flowSettle(t.game); settle(t);
  check("an opponent's Mount does not become saddled", (bf(t, 1).find(c => c.instanceId === opp.instanceId))?.saddledTurn !== t.game.turnNumber);
}

section('Kolodin: Mounts and Vehicles you control have haste (only those, only yours)');
{
  const t = base(); const H = 'Mounts and Vehicles you control have haste.\n' + KOL;
  const kol = mk(t, 0, 'battlefield', SC('Kolodin, Triumph Caster', 'Legendary Creature — Human Artificer', H, { p: 3, t: 3 }));
  const horse = mk(t, 0, 'battlefield', SC('Test Horse', 'Creature — Mount', '', { p: 2, t: 2 }));
  const car = mk(t, 0, 'battlefield', SC('Test Car', 'Artifact — Vehicle', '', { p: 3, t: 3 }));
  const bear = mk(t, 0, 'battlefield', SC('Test Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const theirs = mk(t, 1, 'battlefield', SC('Their Horse', 'Creature — Mount', '', { p: 2, t: 2 }));
  const hs = c => cardHasKeyword(c, definitionFor(t.game, c), 'Haste', t.game);
  check('my Mount and Vehicle have haste', hs(horse) && hs(car));
  check('a Bear, Kolodin himself and an opposing Mount do not', !hs(bear) && !hs(kol) && !hs(theirs), `${hs(bear)} ${hs(kol)} ${hs(theirs)}`);
}
check('Kolodin card is automatic', autoOf('Kolodin, Triumph Caster', 'Legendary Creature — Human Artificer', 'Mounts and Vehicles you control have haste.\n' + KOL + '\nWhenever a Vehicle you control enters, it becomes an artifact creature until end of turn.', { p: 3, t: 3 }));
check('Angrath is automatic', autoOf('Angrath, the Flame-Chained', 'Legendary Planeswalker — Angrath', '+1: Each opponent discards a card and loses 2 life.\n\u22128: ' + ANG, { cost: '{3}{B}{R}' }));

done();
