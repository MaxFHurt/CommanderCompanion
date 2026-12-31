// b204C: Cases are solved at their controller's end step, and their "Solved —" abilities work only then.   node tests/node/b388.mjs
import fs from 'node:fs';
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(388);
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { settle as flowSettle } from '../../src/game/flow.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { defOf } from '../../src/game/helpers.js';
import { abilityRows } from '../../src/game/legal.js';
import { scryfallToDefinition } from '../../src/data/card-api.js';

let uid = 0;
const card = (name, type, text = '', x = {}) => ({ id: `z${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: [], power: x.pt?.[0] ?? null, toughness: x.pt?.[1] ?? null, cmc: x.mv ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
const kase = (name, text) => card(name, 'Enchantment — Case', text, { cost: '{1}{G}', mv: 2, colors: ['G'] });
const SKELETON = kase('Case of the Stashed Skeleton', 'When this Case enters, create a 2/1 black Skeleton creature token and suspect it. (It has menace and can\'t block.)\nTo solve — You control no suspected Skeletons. (If unsolved, solve at the beginning of your end step.)\nSolved — {1}{B}, Sacrifice this Case: Search your library for a card, put it into your hand, then shuffle. Activate only as a sorcery.');
const VISAGE = kase('Case of the Shifting Visage', 'At the beginning of your upkeep, surveil 1.\nTo solve — There are fifteen or more cards in your graveyard. (If unsolved, solve at the beginning of your end step.)\nSolved — Whenever you cast a nonlegendary creature spell, copy that spell. (The copy becomes a token.)');
const GARDEN = kase('Case of the Trampled Garden', 'When this Case enters, distribute two +1/+1 counters among one or two target creatures you control.\nTo solve — Creatures you control have total power 8 or greater. (If unsolved, solve at the beginning of your end step.)\nSolved — Whenever you attack, put a +1/+1 counter on target attacking creature. It gains trample until end of turn.');
const PACT = kase('Case of the Shattered Pact', 'When this Case enters, search your library for a basic land card, reveal it, put it into your hand, then shuffle.\nTo solve — There are five colors among permanents you control. (If unsolved, solve at the beginning of your end step.)\nSolved — At the beginning of combat on your turn, target creature you control gains flying, double strike, and vigilance until end of turn.');
const PULSE = kase('Case of the Crimson Pulse', 'When this Case enters, discard a card, then draw two cards.\nTo solve — You have no cards in hand. (If unsolved, solve at the beginning of your end step.)\nSolved — At the beginning of your upkeep, discard your hand, then draw two cards.');
const GATEWAY = kase('Case of the Gateway Express', 'When this Case enters, choose target creature you don\'t control. Each creature you control deals 1 damage to that creature.\nTo solve — Three or more creatures attacked this turn. (If unsolved, solve at the beginning of your end step.)\nSolved — Creatures you control get +1/+0.');
const FALCON = kase('Case of the Filched Falcon', 'When this Case enters, investigate. (Create a Clue token. It\'s an artifact with "{2}, Sacrifice this token: Draw a card.")\nTo solve — You control three or more artifacts. (If unsolved, solve at the beginning of your end step.)\nSolved — {2}{U}, Sacrifice this Case: Put four +1/+1 counters on target noncreature artifact. It becomes a 0/0 Bird creature with flying in addition to its other types.');
const MASKS = kase('Case of the Burning Masks', 'When this Case enters, it deals 3 damage to target creature an opponent controls.\nTo solve — Three or more sources you controlled dealt damage this turn. (If unsolved, solve at the beginning of your end step.)\nSolved — Sacrifice this Case: Exile the top three cards of your library. Choose one of them. You may play that card this turn.');
const LAB = kase('Case of the Ransacked Lab', 'Instant and sorcery spells you cast cost {1} less to cast.\nTo solve — You\'ve cast four or more instant and sorcery spells this turn. (If unsolved, solve at the beginning of your end step.)\nSolved — Whenever you cast an instant or sorcery spell, draw a card.');
const HOTHOUSE = kase('Case of the Locked Hothouse', 'You may play an additional land on each of your turns.\nTo solve — You control seven or more lands. (If unsolved, solve at the beginning of your end step.)\nSolved — You may look at the top card of your library any time, and you may play lands and cast creature and enchantment spells from the top of your library.');
const PROOF = kase('Case of the Pilfered Proof', 'Whenever a Detective you control enters or is turned face up, put a +1/+1 counter on it.\nTo solve — You control three or more Detectives. (If unsolved, solve at the beginning of your end step.)\nSolved — If one or more tokens would be created under your control, those tokens plus a Clue token are created instead. (It\'s an artifact with "{2}, Sacrifice this token: Draw a card.")');
const GORGON = kase('Case of the Gorgon\'s Kiss', 'When this Case enters, destroy up to one target creature that was dealt damage this turn.\nTo solve — Three or more creature cards were put into graveyards from anywhere this turn. (If unsolved, solve at the beginning of your end step.)\nSolved — This Case is a 4/4 Gorgon creature with deathtouch and lifelink in addition to its other types.');

const BEAR = card('Test Bear', 'Creature — Bear', '', { mv: 2, pt: ['2', '2'], colors: ['G'], cost: '{1}{G}' });
const BIG = card('Test Giant', 'Creature — Giant', '', { mv: 6, pt: ['8', '8'], colors: ['R'] });
const FIVE = card('Test Rainbow', 'Artifact', '', { colors: ['W', 'U', 'B', 'R', 'G'] });
const ROCK = card('Test Rock', 'Artifact', '', { mv: 2 });
const OPT = card('Test Study', 'Instant', 'You gain 1 life.', { mv: 1, colors: ['U'], cost: '{U}' });
const LAND = card('Test Waste', 'Land', '');
const DETECTIVE = card('Test Sleuth', 'Creature — Human Detective', '', { mv: 2, pt: ['2', '2'] });

function put(t, i, s, zone = 'battlefield') {
  const d = scryfallToDefinition(s), id = `b388-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const p = t.P(i), c = p.deck.remainingLibrary.pop();
  Object.assign(c, { definitionId: id, zone, controllerId: p.playerId, ownerId: p.playerId, enteredTurn: 0, controlSinceTurn: 0, counters: {}, temporaryEffects: [] });
  const z = zone === 'library' ? p.deck.remainingLibrary : p.deck[zone];
  if (zone === 'library') z.unshift(c); else z.push(c);
  return c;
}
function setup() {
  const t = newGame(['simic', 'simic']); t.keepAll(); t.autoPass = false;
  for (const p of t.game.players) { p.deck.hand.splice(0).forEach(c => { c.zone = 'library'; p.deck.remainingLibrary.push(c); }); }
  return t;
}
function settle(t, a = {}) {
  const asked = [];
  for (let n = 0; n < 80; n++) {
    flowSettle(t.game); t.passAll();
    const d = t.decision();
    if (!d) break;
    asked.push(d);
    let v;
    for (const [k, x] of Object.entries(a)) if (d.key.includes(k)) v = typeof x === 'function' ? x(d) : x;
    if (v === undefined) v = d.kind === 'arrange' ? { top: (d.cards || []).map(c => c.id), other: [] } : d.kind === 'confirm' ? true : d.kind === 'choose-many' ? (d.options || []).slice(0, d.min || 0).map(o => o.id) : d.kind === 'number' ? d.min || 0 : d.allowNone ? null : d.options?.find(o => !o.disabled)?.id;
    const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false });
    if (!r.ok) throw new Error(`answer ${d.key}: ${r.error} ${JSON.stringify(v)}`);
  }
  return asked;
}
const mana = (t, i) => { for (const c of ['W', 'U', 'B', 'R', 'G', 'C']) t.edit({ kind: 'mana', playerId: t.P(i).playerId, color: c, delta: 20, amount: 20 }); };
const enter = (t, i, s) => { const c = put(t, i, s, 'hand'); t.edit({ kind: 'move', instanceId: c.instanceId, to: 'battlefield' }); settle(t); return c; };
const cast = (t, i, s) => { const c = put(t, i, s, 'hand'); mana(t, i); const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(i)); if (!r.ok) throw new Error(`${s.name}: ${r.error}`); settle(t); return c; };
const rows = (t, c) => abilityRows(t.game, t.P(0), c);
const activate = (t, c) => { mana(t, 0); const row = rows(t, c).find(x => /Solved|Search|four|Exile/.test(x.ability.text || '')); if (!row) return { ok: false, error: 'no ability' }; const r = t.ctl.dispatch({ type: 'activate', instanceId: c.instanceId, abilityId: row.ability.id }, t.as(0)); if (r.ok) settle(t); return r; };
/** Ends player 0's turn (their end step), then the opponent's, back to player 0's main phase. */
function endOwn(t) {
  for (let n = 0; n < 12 && t.game.activePlayerId === t.P(0).playerId; n++) { const r = t.try(0, { type: 'end-turn' }); settle(t); t.discardIfNeeded(0); settle(t); if (!r.ok && !t.game.flow.discard) throw new Error(r.error); }
}
function backToMe(t) {
  for (let n = 0; n < 12 && t.game.activePlayerId !== t.P(0).playerId; n++) { t.try(1, { type: 'end-turn' }); settle(t); t.discardIfNeeded(1); settle(t); }
}
const round = t => { endOwn(t); backToMe(t); };
const field = (t, c) => t.P(0).deck.battlefield.find(x => x.instanceId === c.instanceId);
const tokens = (t, name) => t.P(0).deck.battlefield.filter(c => c.token && (!name || new RegExp(name).test(defOf(t.game, c)?.name || '')));
const solvedLog = (t, name) => t.game.log.some(e => e.text.includes(`${name} is solved.`));
const hand = t => t.P(0).deck.hand.length;
const run = (label, fn) => { section(label); try { fn(); } catch (e) { check(`${label}: ran`, false, e.stack.split('\n').slice(0, 5).join(' | ')); } };
const combat = (t, ids) => {
  t.try(0, { type: 'next-phase' }); settle(t);
  const r = t.try(0, { type: 'attack', attacks: ids.map(c => ({ instanceId: c.instanceId, defenderId: t.P(1).playerId })) }); if (!r.ok) throw new Error(`attack: ${r.error} ${t.game.phase}`); settle(t);
  if (t.game.flow.blocks) { t.try(1, { type: 'block', assignments: [] }); settle(t); }
};

run('Stashed Skeleton', () => {
  const t = setup(), k = enter(t, 0, SKELETON);
  check('a suspected Skeleton token was made', tokens(t, 'Skeleton').some(c => c.suspected));
  check('unsolved: the ability is not offered', !rows(t, field(t, k)).some(r => r.legal !== false && /Search/.test(r.ability.text)));
  round(t);
  check('with a suspected Skeleton it stays unsolved', !field(t, k).solved);
  t.edit({ kind: 'move', instanceId: tokens(t, 'Skeleton')[0].instanceId, to: 'graveyard' }); settle(t);
  check('not solved before the end step', !field(t, k).solved);
  round(t);
  check('solved at your end step', field(t, k).solved === true && solvedLog(t, 'Case of the Stashed Skeleton'));
  const n = hand(t), r = activate(t, field(t, k));
  check('solved: the search can be activated', r.ok, r.error);
  check('the Case is sacrificed and a card taken', !field(t, k) && hand(t) === n + 1, `${hand(t) - n}`);
});

run('Shifting Visage', () => {
  const t = setup(), k = enter(t, 0, VISAGE);
  cast(t, 0, BEAR);
  check('unsolved: no copy', tokens(t).length === 0);
  for (let i = 0; i < 16; i++) put(t, 0, LAND, 'graveyard');
  round(t);
  check('solved with fifteen cards in the graveyard', field(t, k).solved === true);
  cast(t, 0, BEAR);
  check('solved: the creature spell is copied', tokens(t, 'Test Bear').length === 1, `${tokens(t).length}`);
});

run('Crimson Pulse', () => {
  const t = setup(); put(t, 0, LAND, 'hand'); put(t, 0, LAND, 'hand');
  const k = enter(t, 0, PULSE);
  round(t);
  check('cards in hand: unsolved', !field(t, k).solved);
  const gy = t.P(0).deck.graveyard.length;
  check('unsolved: nothing discarded at upkeep', gy <= 3);
  t.P(0).deck.hand.splice(0).forEach(c => { c.zone = 'library'; t.P(0).deck.remainingLibrary.push(c); });
  endOwn(t);
  check('solved with no cards in hand', field(t, k).solved === true);
  put(t, 0, LAND, 'hand');
  const g2 = t.P(0).deck.graveyard.length; backToMe(t);
  check('solved: discards the hand at upkeep', t.P(0).deck.graveyard.length >= g2 + 1, `${t.P(0).deck.graveyard.length - g2}`);
});

run('Trampled Garden', () => {
  const t = setup(), big = put(t, 0, BIG), k = enter(t, 0, GARDEN);
  const before = () => Number(field(t, big).counters['+1/+1'] || 0);
  const c0 = before(); combat(t, [field(t, big)]);
  check('unsolved: attacking adds no counter', before() === c0, `${before() - c0}`);
  round(t);
  check('solved with total power 8 or greater', field(t, k).solved === true);
  const c1 = before(); combat(t, [field(t, big)]);
  check('solved: attacking adds a counter', before() === c1 + 1, `${before() - c1}`);
});

run('Shattered Pact', () => {
  const t = setup(), bear = put(t, 0, BEAR), k = enter(t, 0, PACT);
  round(t);
  check('one colour: unsolved', !field(t, k).solved);
  put(t, 0, FIVE); round(t);
  check('solved with five colors', field(t, k).solved === true);
  t.try(0, { type: 'next-phase' }); settle(t);
  check('solved: combat grants flying', cardHasKeyword(field(t, bear), defOf(t.game, bear), 'flying', t.game), t.game.phase);
});

run('Gateway Express', () => {
  const t = setup(), a = put(t, 0, BEAR), b = put(t, 0, BEAR), c = put(t, 0, BEAR), victim = put(t, 1, BIG), k = enter(t, 0, GATEWAY);
  check('entering: three creatures deal 1 damage each', Number(t.P(1).deck.battlefield.find(x => x.instanceId === victim.instanceId)?.damageMarked || t.P(1).deck.battlefield.find(x => x.instanceId === victim.instanceId)?.damage || 0) === 3);
  const p = () => effectivePower(field(t, a), defOf(t.game, field(t, a)), t.game);
  check('unsolved: no bonus', p() === 2, `${p()}`);
  combat(t, [a, b]); round(t);
  check('two attackers: unsolved', !field(t, k).solved);
  combat(t, [field(t, a), field(t, b), field(t, c)]); endOwn(t);
  check('solved with three attackers', field(t, k).solved === true);
  check('solved: +1/+0', p() === 3, `${p()}`);
  t.edit({ kind: 'move', instanceId: k.instanceId, to: 'graveyard' }); t.edit({ kind: 'move', instanceId: k.instanceId, to: 'battlefield' }); settle(t);
  check('returned to the battlefield, it is unsolved again', !field(t, k).solved && p() === 2, `${p()}`);
});

run('Filched Falcon', () => {
  const t = setup(), rock = put(t, 0, ROCK), k = enter(t, 0, FALCON);
  check('unsolved: cannot be activated', !activate(t, field(t, k)).ok);
  round(t);
  check('two artifacts: unsolved', !field(t, k).solved);
  put(t, 0, ROCK); round(t);
  check('solved with three artifacts', field(t, k).solved === true);
  mana(t, 0);
  const row = rows(t, field(t, k)).find(x => /four/.test(x.ability.text));
  const r = t.try(0, { type: 'activate', instanceId: k.instanceId, abilityId: row?.ability.id });
  settle(t, { target: rock.instanceId });
  check('solved: the artifact gets four counters', r.ok && !field(t, k) && t.P(0).deck.battlefield.some(c => c.counters?.['+1/+1'] === 4), r.error);
});

run('Burning Masks', () => {
  const t = setup(), a = put(t, 0, BEAR), b = put(t, 0, BEAR); put(t, 1, BIG);
  const k = enter(t, 0, MASKS);
  check('unsolved: cannot be activated', !activate(t, field(t, k)).ok);
  combat(t, [a]); round(t);
  check('one source: unsolved', !field(t, k).solved);
  t.edit({ kind: 'move', instanceId: k.instanceId, to: 'graveyard' }); put(t, 1, BIG);
  t.edit({ kind: 'move', instanceId: k.instanceId, to: 'battlefield' }); settle(t);
  combat(t, [field(t, a), field(t, b)]); endOwn(t);
  check('solved with three sources (two attackers and the Case)', field(t, k).solved === true);
  backToMe(t);
  const ex = t.P(0).deck.exile.length, r = activate(t, field(t, k));
  check('solved: exiles three cards', r.ok && t.P(0).deck.exile.length === ex + 3, `${r.error} ${t.P(0).deck.exile.length - ex}`);
});

run('Ransacked Lab', () => {
  const t = setup(), k = enter(t, 0, LAB);
  for (let i = 0; i < 3; i++) cast(t, 0, OPT);
  check('unsolved: no card drawn', hand(t) === 0, `${hand(t)}`);
  endOwn(t); check('three spells: unsolved', !field(t, k).solved); backToMe(t);
  t.P(0).deck.hand.splice(0).forEach(c => { c.zone = 'library'; t.P(0).deck.remainingLibrary.push(c); });
  for (let i = 0; i < 4; i++) cast(t, 0, OPT);
  endOwn(t); check('solved after four spells', field(t, k).solved === true); backToMe(t);
  const n = hand(t); cast(t, 0, OPT);
  check('solved: casting draws a card', hand(t) === n + 1, `${hand(t) - n}`);
});

run('Cases with a Solved ability the game does not apply stay by hand', () => {
  for (const [s, ok] of [[SKELETON, true], [VISAGE, true], [GARDEN, true], [PACT, true], [PULSE, true], [GATEWAY, true], [FALCON, true], [MASKS, true], [HOTHOUSE, false], [PROOF, false], [GORGON, false]]) {
    const a = analyzeDefinitionSupport(scryfallToDefinition(s));
    check(`${s.name}: ${ok ? 'no gaps' : 'by hand'}`, ok ? a.unsupported.filter(u => !u.startsWith('Static: ')).length === 0 : a.unsupported.some(u => u.startsWith('Other: a Case line')), JSON.stringify(a.unsupported));
  }
  const odd = kase('Case of the Test', 'To solve — You have a very good day. (If unsolved, solve at the beginning of your end step.)\nSolved — {T}: Add {G}.');
  check('an unread To solve condition: by hand', !analyzeDefinitionSupport(scryfallToDefinition(odd)).fullyAutomated);
});
done();
