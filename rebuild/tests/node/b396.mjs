// Phase 14 batch 97 (agent C): wordings in effects-b207C.js, played through the gather (resolution choices) and applyEffects,
// triggers through queueTriggers' bindings, combat through resolveCombat.   node tests/node/b396.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { gatherB207C } from '../../src/engine/effects-b207C.js';
import { resolveCombat, cardHasKeyword, effectivePower } from '../../src/engine/combat.js';
import { triggerBindings } from '../../src/game/ops.js';
import { castModes } from '../../src/game/casting.js';
import { queueTriggers } from '../../src/engine/triggers.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.mv ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b396-def-${++uid}`;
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
const comp = (text, name) => compileEffectText(text, { sourceName: name });
const top = (t, i, cards) => cards.slice().reverse().map(s => { const lib = t.P(i).deck.remainingLibrary, c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); return c; }).reverse();
const BEAR = SC('Bear', 'Creature — Bear', '', { p: '2', t: '2', mv: 2 });
const names = (t, i, zone) => (t.P(i).deck[zone] || []).map(c => t.game.cardDefinitions[c.definitionId]?.name);
const has = (t, i, c, zone) => (t.P(i).deck[zone] || []).some(x => x.instanceId === c.instanceId);
// compile, answer the resolution choices with `answer(spec)`, then apply.
function play(t, name, text, bindings = {}, answer = () => true, sourceId = null) {
  const r = comp(text, name);
  if (!r.supported) throw new Error(`${name}: not supported ${JSON.stringify(r.unsupported)}`);
  const b = { sourceId, ...bindings }, asks = [];
  gatherB207C(t.game, { effects: r.effects, name, sourceId }, t.P(0), b, (key, make) => { const spec = make(); asks.push(spec); return answer(spec); }, { planMana: () => ({ ok: true }), pay: () => { asks.push('paid'); } });
  applyEffects(t.game, t.P(0).playerId, r.effects, b);
  return { r, b, asks };
}

section('Dwarven Driller / Molten Influence: the controller may take the damage instead');
for (const take of [true, false]) {
  const t = base(); const land = mk(t, 1, 'battlefield', SC('Field', 'Land')); const src = mk(t, 0, 'battlefield', SC('Dwarven Driller', 'Creature — Dwarf', '', { p: '2', t: '2' }));
  const life = t.P(1).life;
  const { asks } = play(t, 'Dwarven Driller', 'Destroy target land unless its controller has this creature deal 2 damage to them.', { target0: land.instanceId }, () => take, src.instanceId);
  check(`take=${take}: the land's controller is asked`, asks[0]?.playerId === t.P(1).playerId);
  check(`take=${take}: land ${take ? 'stays' : 'is destroyed'}, life ${take ? '-2' : 'same'}`, has(t, 1, land, take ? 'battlefield' : 'graveyard') && t.P(1).life === life - (take ? 2 : 0), `${t.P(1).life}`);
}
for (const take of [true, false]) {
  const t = base(); const spell = mk(t, 1, 'exile', SC('Bolt', 'Instant'));
  t.P(1).deck.exile.splice(t.P(1).deck.exile.indexOf(spell), 1); spell.zone = 'stack';
  t.game.stack = [{ id: 's1', kind: 'spell', controllerId: t.P(1).playerId, card: spell, label: 'Bolt' }];
  const life = t.P(1).life;
  play(t, 'Molten Influence', 'Counter target instant or sorcery spell unless its controller has Molten Influence deal 4 damage to them.', { stack0: 's1' }, () => take);
  check(`Molten take=${take}: spell ${take ? 'stays' : 'is countered'}`, (t.game.stack.length === 1) === take && t.P(1).life === life - (take ? 4 : 0), `${t.game.stack.length} ${t.P(1).life}`);
}

section('Predict');
for (const named of ['Bear', 'Other']) {
  const t = base(); top(t, 1, [BEAR]); const h = t.P(0).deck.hand.length, gy = t.P(1).deck.graveyard.length;
  play(t, 'Predict', 'Choose a card name, then target player mills a card. If a card with the chosen name was milled this way, you draw two cards. Otherwise, you draw a card.', { player0: t.P(1).playerId, nameB207C: named });
  check(`named ${named}: one card milled, draw ${named === 'Bear' ? 2 : 1}`, t.P(1).deck.graveyard.length === gy + 1 && t.P(0).deck.hand.length === h + (named === 'Bear' ? 2 : 1), `${t.P(0).deck.hand.length - h}`);
}

section('Snag and Mirror Strike in real combat');
const combat = (t, blocked) => {
  const a = mk(t, 1, 'battlefield', SC('Attacker', 'Creature — Beast', '', { p: '3', t: '3' }));
  const b = blocked ? mk(t, 0, 'battlefield', SC('Wall', 'Creature — Wall', '', { p: '0', t: '9' })) : null;
  t.game.combatState = { attackers: [{ instanceId: a.instanceId, playerId: t.P(1).playerId, defenderId: t.P(0).playerId, blocksConfirmed: true }], defenders: [t.P(0).playerId], blocks: { [t.P(0).playerId]: { confirmed: true, assignments: b ? [{ attackerId: a.instanceId, blockerId: b.instanceId }] : [] } }, damage: [] };
  return a;
};
for (const spell of [false, true]) {
  const t = base(); combat(t, false); const me = t.P(0).life;
  if (spell) play(t, 'Snag', 'Prevent all combat damage that would be dealt by unblocked creatures this turn.');
  resolveCombat(t.game);
  check(`Snag ${spell}: unblocked damage ${spell ? 'prevented' : 'dealt'}`, t.P(0).life === me - (spell ? 0 : 3), `${t.P(0).life}`);
}
{
  const t = base(); const a = combat(t, true);
  const own = mk(t, 0, 'battlefield', SC('Striker', 'Creature — Beast', '', { p: '1', t: '1' }));
  play(t, 'Snag', 'Prevent all combat damage that would be dealt by unblocked creatures this turn.');
  resolveCombat(t.game);
  const wall = t.P(0).deck.battlefield.find(c => t.game.cardDefinitions[c.definitionId]?.name === 'Wall');
  check('Snag: a blocked attacker still deals damage', Number(wall?.damage || wall?.damageMarked || 0) === 3, JSON.stringify(wall));
}
for (const blocked of [false, true]) {
  const t = base(); const a = combat(t, blocked); const me = t.P(0).life, them = t.P(1).life;
  play(t, 'Mirror Strike', 'All combat damage that would be dealt to you this turn by target unblocked creature is dealt to its controller instead.', { target0: a.instanceId });
  resolveCombat(t.game);
  check(`Mirror Strike blocked=${blocked}`, t.P(0).life === me && t.P(1).life === them - (blocked ? 0 : 3), `${t.P(0).life} ${t.P(1).life}`);
}

section('Proteus');
{
  const r = comp('it becomes the creature type of your choice.', 'Proteus Machine');
  const t = base(); const p = mk(t, 0, 'battlefield', SC('Proteus Machine', 'Artifact Creature — Shapeshifter', '', { p: '2', t: '2' }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: p.instanceId, [r.requirements[0].bind]: 'Dragon' });
  const fx = (p.temporaryEffects || []).find(e => e.kind === 'animate');
  check('Proteus: an indefinite type change', !!fx && !fx.expires && fx.subtypes.includes('Dragon'), JSON.stringify(fx));
}

section('Phenomenon Investigators / Visions / Disciple / Sigil');
for (const yes of [true, false]) {
  const t = base(); const src = mk(t, 0, 'battlefield', SC('Phenomenon Investigators', 'Creature — Human', '', { p: '3', t: '4', mv: 4 }));
  const rel = mk(t, 0, 'battlefield', SC('Relic', 'Artifact')); const land = mk(t, 0, 'battlefield', SC('Field', 'Land')); const h = t.P(0).deck.hand.length;
  const { asks } = play(t, 'Phenomenon Investigators', 'you may return a nonland permanent you own to your hand. If you do, draw a card.', {}, () => (yes ? rel.instanceId : 'skip'), src.instanceId);
  check(`return ${yes}`, has(t, 0, rel, yes ? 'hand' : 'battlefield') && t.P(0).deck.hand.length === h + (yes ? 2 : 0) && !asks[0].options.some(o => o.id === land.instanceId), `${t.P(0).deck.hand.length - h}`);
}
{
  const t = base(); const a = mk(t, 1, 'graveyard', BEAR), b = mk(t, 1, 'graveyard', SC('Ox', 'Creature — Ox', '', { p: '2', t: '4' }));
  const { asks } = play(t, 'Visions of Dread', 'Target opponent puts a creature card of their choice from their graveyard onto the battlefield under your control.', { player0: t.P(1).playerId }, () => b.instanceId);
  check('the opponent chooses; it enters under your control', asks[0].playerId === t.P(1).playerId && (t.P(0).deck.battlefield || []).some(c => c.instanceId === b.instanceId) && has(t, 1, a, 'graveyard'));
}
for (const yes of [true, false]) {
  const t = base(); const d = mk(t, 0, 'hand', BEAR); const [want, other] = top(t, 0, [SC('Two', 'Artifact', '', { mv: 2 }), SC('Three', 'Artifact', '', { mv: 3 })]);
  const { asks } = play(t, 'Disciple of Deceit', 'you may discard a nonland card. If you do, search your library for a card with the same mana value as that card, reveal it, put it into your hand, then shuffle.', {}, spec => (!yes ? 'skip' : spec.prompt.startsWith('Discard') ? d.instanceId : want.instanceId));
  check(`discard ${yes}`, has(t, 0, d, yes ? 'graveyard' : 'hand') && has(t, 0, want, yes ? 'hand' : 'remainingLibrary') && (!yes || !asks[1].options.some(o => o.id === other.instanceId)));
}
for (const n of [3, 1]) {
  const t = base(); for (let i = 0; i < n; i++) mk(t, 0, 'graveyard', BEAR); const me = mk(t, 0, 'battlefield', BEAR); top(t, 0, [BEAR]);
  play(t, 'Sigil of Myrkul', 'mill a card. When you do, if there are four or more creature cards in your graveyard, put a +1/+1 counter on target creature you control and it gains deathtouch until end of turn.', {}, () => me.instanceId);
  const on = n === 3;
  check(`Sigil with ${n}+1 creature cards`, Number(me.counters?.['+1/+1'] || 0) === (on ? 1 : 0) && cardHasKeyword(me, t.game.cardDefinitions[me.definitionId], 'deathtouch', t.game) === on && t.P(0).deck.graveyard.length === n + 1);
}

section('Moonlace / Nascent Metamorph');
{
  const t = base(); const c = mk(t, 1, 'battlefield', SC('Red Bear', 'Creature — Bear', '', { p: '2', t: '2', colors: ['R'] }));
  play(t, 'Moonlace', 'Target spell or permanent becomes colorless.', { target0: c.instanceId });
  const { withOverlay } = await import('../../src/engine/overlay.js');
  check('colorless, with no end', (withOverlay(c, t.game.cardDefinitions[c.definitionId]).colors || []).length === 0 && !c.temporaryEffects.at(-1).expires);
}
{
  const t = base(); const src = mk(t, 0, 'battlefield', SC('Nascent Metamorph', 'Creature — Shapeshifter', '', { p: '1', t: '1' }));
  const [land, big] = top(t, 1, [SC('Field', 'Land'), SC('Giant', 'Creature — Giant', '', { p: '7', t: '7' })]); const n = t.P(1).deck.remainingLibrary.length;
  play(t, 'Nascent Metamorph', 'target opponent reveals cards from the top of their library until they reveal a creature card. This creature becomes a copy of that card until end of turn. Then that player puts all cards revealed this way on the bottom of their library in a random order.', { player0: t.P(1).playerId }, () => true, src.instanceId);
  const lib = t.P(1).deck.remainingLibrary;
  check('copies the creature until end of turn, revealed cards go to the bottom', src.copyDef?.name === 'Giant' && src.copyUntilTurn === t.game.turnNumber && lib.length === n && lib.slice(-2).map(c => c.instanceId).sort().join() === [land, big].map(c => c.instanceId).sort().join());
}

section('Keldon Flamesage / Isperia / Borderland Explorer / Diminishing Returns');
for (const cast of [true, false]) {
  const t = base(); const src = mk(t, 0, 'battlefield', SC('Keldon Flamesage', 'Creature — Human', '', { p: '2', t: '3' }));
  const [big, ok1] = top(t, 0, [SC('Big', 'Sorcery', '', { mv: 5 }), SC('Small', 'Instant', '', { mv: 2 })]);
  const { asks } = play(t, 'Keldon Flamesage', "look at the top X cards of your library, where X is this creature's power. You may exile an instant or sorcery card with mana value X or less from among them. Put the rest on the bottom of your library in a random order. You may cast the exiled card without paying its mana cost.", {}, spec => (spec.kind === 'confirm' ? cast : ok1.instanceId), src.instanceId);
  check(`cast=${cast}: only MV<=2 offered, exiled, rest to bottom`, !asks[0].options.some(o => o.id === big.instanceId) && has(t, 0, ok1, 'exile') && t.P(0).deck.remainingLibrary.at(-1).instanceId === big.instanceId && (t.game.flow?.freeCastQueue || []).some(x => x.instanceId === ok1.instanceId) === cast);
}
for (const named of ['Bear', 'Nothing']) {
  const t = base(); mk(t, 1, 'hand', BEAR); const [fly, walk] = top(t, 0, [SC('Bird', 'Creature — Bird', 'Flying', { p: '1', t: '1', keywords: ['Flying'] }), BEAR]);
  const { asks } = play(t, 'Isperia the Inscrutable', 'choose a card name. That player reveals their hand. If a card with the chosen name is revealed this way, search your library for a creature card with flying, reveal it, put it into your hand, then shuffle.', { eventPlayer: t.P(1).playerId }, spec => (spec.kind === 'text' ? named : fly.instanceId));
  check(`named ${named}`, has(t, 0, fly, named === 'Bear' ? 'hand' : 'remainingLibrary') && !asks.some(a => a.options?.some(o => o.id === walk.instanceId)));
}
{
  const t = base(); const mine = mk(t, 0, 'hand', BEAR); const theirs = mk(t, 1, 'hand', BEAR); const forest = top(t, 0, [SC('Island', 'Basic Land — Island')])[0]; const h1 = t.P(1).deck.hand.length;
  play(t, 'Borderland Explorer', 'each player may discard a card. Each player who discarded a card this way may search their library for a basic land card, reveal it, put it into their hand, then shuffle.', {}, spec => (spec.playerId === t.P(1).playerId ? 'skip' : spec.prompt.startsWith('Discard') ? mine.instanceId : forest.instanceId));
  check('only the player who discarded searches', has(t, 0, mine, 'graveyard') && has(t, 0, forest, 'hand') && has(t, 1, theirs, 'hand') && t.P(1).deck.hand.length === h1);
}
{
  const t = base(); mk(t, 0, 'hand', BEAR); mk(t, 1, 'graveyard', BEAR); const n0 = t.P(0).deck.remainingLibrary.length + 1;
  play(t, 'Diminishing Returns', 'Each player shuffles their hand and graveyard into their library. You exile the top ten cards of your library. Then each player draws up to seven cards.', {}, spec => (spec.playerId === t.P(0).playerId ? 7 : 3));
  check('hands and graveyards shuffled, ten exiled, each draws what they chose', t.P(0).deck.hand.length === 7 && t.P(1).deck.hand.length === 3 && t.P(1).deck.graveyard.length === 0 && t.P(0).deck.exile.length === 10 && t.P(0).deck.remainingLibrary.length === n0 - 17, `${t.P(0).deck.hand.length} ${t.P(1).deck.hand.length} ${t.P(0).deck.exile.length} ${t.P(0).deck.remainingLibrary.length} ${n0}`);
}

section('Visions of Dread: flashback costs {X} less');
for (const cmd of [true, false]) {
  const t = base(); const v = mk(t, 0, 'graveyard', SC('Visions of Dread', 'Sorcery', 'Target opponent puts a creature card of their choice from their graveyard onto the battlefield under your control.\nFlashback {8}{B}{B}. This spell costs {X} less to cast this way, where X is the greatest mana value of a commander you own on the battlefield or in the command zone.'));
  const boss = mk(t, 0, 'hand', SC('Boss', 'Legendary Creature — Human', '', { p: '3', t: '3', mv: 5 })); t.P(0).deck.hand.splice(t.P(0).deck.hand.indexOf(boss), 1); boss.zone = 'commandZone'; t.P(0).deck.commandZone = [boss];
  t.P(0).commanders = cmd ? [{ cardId: boss.definitionId }] : [];
  const m = castModes(t.game, t.P(0), v, t.game.cardDefinitions[v.definitionId]).find(x => x.id === 'flashback');
  check(`commander=${cmd}: flashback ${cmd ? '{3}{B}{B}' : '{8}{B}{B}'}`, m?.cost === (cmd ? '{3}{B}{B}' : '{8}{B}{B}'), JSON.stringify(m));
}

section('the real combat event binds the damaged player (Isperia)');
{
  const t = base(); const a = mk(t, 0, 'battlefield', SC('Isperia the Inscrutable', 'Legendary Creature — Sphinx', 'Flying\nWhenever Isperia the Inscrutable deals combat damage to a player, choose a card name. That player reveals their hand. If a card with the chosen name is revealed this way, search your library for a creature card with flying, reveal it, put it into your hand, then shuffle.', { p: '3', t: '6', keywords: ['Flying'] }));
  t.game.combatState = { attackers: [{ instanceId: a.instanceId, playerId: t.P(0).playerId, defenderId: t.P(1).playerId }], defenders: [t.P(1).playerId], blocks: { [t.P(1).playerId]: { confirmed: true, assignments: [] } }, damage: [] };
  resolveCombat(t.game, { onEvent: e => queueTriggers(t.game, e) });
  const item = (t.game.stack || []).find(x => x.sourceId === a.instanceId) || (t.game.pendingTriggers || []).find(x => x.sourceId === a.instanceId);
  const bind = item ? triggerBindings(t.game, item) : {};
  check('eventPlayer is the damaged player', bind.eventPlayer === t.P(1).playerId, JSON.stringify([!!item, bind]));
}

section('near-misses stay by hand');
for (const [s, n] of [['Destroy target land unless its controller has Other deal 2 damage to them.', 'Dwarven Driller'], ['Prevent all combat damage that would be dealt by blocked creatures this turn.', 'Snag'], ['it becomes the creature type of your choice and gains flying.', 'Proteus Machine']])
  check(`not read: ${s}`, !comp(s, n).supported, JSON.stringify(comp(s, n).effects));
done();
