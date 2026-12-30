// Card rules batch 82 (agent B): each new wording played through the real game (effects-b192B.js).
//   node tests/node/b351.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(351);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { moveCard, definitionFor, applyEffects, compileEffectText, locateCardInGame } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { effectivePower, effectiveToughness, cardHasKeyword, resolveCombat } from '../../src/engine/combat.js';
import { abilityRows } from '../../src/game/legal.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { collectTriggers } from '../../src/engine/triggers.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, loyalty: x.loyalty ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
const DFC = (name, type, text, backName, backType, backText, x = {}) => ({ ...SC(name, type, text, x), name: `${name} // ${backName}`, layout: 'transform', card_faces: [{ name, type_line: type, oracle_text: text, mana_cost: '', power: x.p ?? null, toughness: x.t ?? null, colors: [] }, { name: backName, type_line: backType, oracle_text: backText, mana_cost: '', power: x.bp ?? null, toughness: x.bt ?? null, colors: [] }] });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b192B-def-${++uid}`;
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
const creature = (t, i, name, p = 2, tough = 2, type = 'Creature — Bear', x = {}) => mk(t, i, 'battlefield', SC(name, type, x.text || '', { p: String(p), t: String(tough), ...x }));
const bf = (t, i) => t.P(i).deck.battlefield;
const gy = (t, i = 0) => t.P(i).deck.graveyard;
const lib = (t, i = 0) => t.P(i).deck.remainingLibrary;
const has = (list, c) => list.some(x => x.instanceId === c.instanceId);
const named = (t, i, n) => bf(t, i).filter(c => definitionFor(t.game, c)?.name === n);
const hand = (t, i = 0) => t.P(i).deck.hand.length;
const top = (t, i, cards) => { const l = lib(t, i); return cards.slice().reverse().map(s => { const c = mk(t, i, 'library', s); l.splice(l.indexOf(c), 1); l.unshift(c); return c; }).reverse(); };
const BEAR = (n = 'Cub', x = {}) => SC(n, 'Creature — Bear', '', { p: '2', t: '2', ...x });
let asked = [];
/** Resolve everything on the stack and waiting triggers, answering each question with `pick(decision)`. */
function settle(t, pick = () => undefined) {
  asked = [];
  for (let n = 0; n < 80; n++) {
    const d = t.decision();
    if (d) { asked.push(d); let v = pick(d); if (d.kind === 'choose-many' && typeof v === 'string') v = [v]; t.answer(v !== undefined ? v : d.kind === 'confirm' ? true : d.kind === 'number' ? d.max : d.kind === 'choose-many' ? d.options.slice(0, d.max).map(o => o.id) : d.options[0].id); continue; }
    if (!(t.game.stack || []).length && !(t.game.pendingTriggers || []).length) break;
    if (!t.game.flow.priority?.holderId) t.game.flow.priority = { holderId: t.P(0).playerId, passed: [] };
    t.do(t.game.players.findIndex(p => p.playerId === t.game.flow.priority.holderId), { type: 'pass' });
  }
}
const fire = (t, event, pick) => { queueTriggers(t.game, event); settle(t, pick); };
const die = (t, c, pick) => { moveCard(t.game, c.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) }); settle(t, pick); };
const activate = (t, c, match, pick) => {
  const row = abilityRows(t.game, t.P(0), c).find(r => match.test(r.ability.text));
  if (!row) return { ok: false, error: 'no ability' };
  const r = t.ctl.dispatch({ type: 'activate', instanceId: c.instanceId, abilityId: row.ability.id }, t.as(0));
  if (r.ok) settle(t, pick);
  return r;
};
const main = t => { t.game.activePlayerId = t.P(0).playerId; t.game.phase = 'precombat-main'; };
const def = (t, c) => definitionFor(t.game, c)?.name;
const pid = (t, i) => t.P(i).playerId;
const inLib = (t, i, c) => has(lib(t, i), c);
const card = (name, type, text = '', x = {}) => SC(name, type, text, x);
const LAND = () => card('Test Isle', 'Land');
const perm = (t, i, name, type, text, x = {}) => mk(t, i, 'battlefield', card(name, type, text, x));
const enter = (t, c, pick) => fire(t, { type: 'enters-battlefield', sourceId: c.instanceId, controllerId: pid(t, 0), ownerId: pid(t, 0), typeLine: 'Creature', definitionId: c.definitionId }, pick);
const mana = (t, i = 0) => { for (const c of ['W', 'U', 'B', 'R', 'G', 'C']) t.edit({ kind: 'mana', playerId: pid(t, i), color: c, delta: 30, amount: 30 }); };
const life = (t, i = 0) => t.P(i).life;
/** Cast a card from P0's hand through the real game. */
const cast = (t, s, pick) => {
  const c = mk(t, 0, 'hand', { ...s, mana_cost: s.mana_cost || '{1}' }); mana(t);
  const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
  if (r.ok) settle(t, pick);
  if (!r.ok) console.log('cast: ' + r.error);
  return { c, r };
};
const src = (t, i, name, text, type = 'Enchantment', x = {}) => perm(t, i, name, type, text, x);
const step = (t, i, phase) => { t.game.activePlayerId = pid(t, i); t.game.phase = phase; };
const red = (n = 'Imp') => SC(n, 'Creature — Imp', '', { p: '3', t: '3', colors: ['R'] });
const comp = (text, name) => compileEffectText(text, { sourceName: name });
const fx = (t, text, name, bindings = {}) => { const r = comp(text, name); applyEffects(t.game, pid(t, 0), r.effects, { onEvent: e => queueTriggers(t.game, e), ...bindings }); settle(t); return r; };
const oneTurn = (t) => {};
const st = (t, i, o = {}) => (t.P(i).statuses = o);
const endStep = (t, i = 0, pick) => { step(t, i, 'ending'); fire(t, { type: 'end-step', playerId: pid(t, i) }, pick); };
const upkeep = (t, i = 0, pick) => { step(t, i, 'upkeep'); fire(t, { type: 'upkeep', playerId: pid(t, i) }, pick); };
const give = (t, i, name) => mk(t, i, 'hand', BEAR(name));
const sorcery = (t, name, text, pick) => { main(t); return cast(t, card(name, 'Sorcery', text), d => (d.options?.find(o => o.label === 'P2')?.id) ?? pick?.(d)); };
const ans = re => d => (d.kind === 'choose-one' ? d.options.find(o => re.test(o.label))?.id : undefined);

section("Urza's Bauble");
{
  const t = base(); main(t);
  const b = perm(t, 0, "Urza's Bauble", 'Artifact', "{T}, Sacrifice this artifact: Look at a card at random in target player's hand. You draw a card at the beginning of the next turn's upkeep.");
  give(t, 1, 'Secret Bear');
  const h = hand(t);
  const r = activate(t, b, /random/, d => d.options?.find(o => o.label === 'P2')?.id);
  check('activates', r.ok, r.error);
  check('looks at a random card of the chosen player', t.game.log.some(e => /looks at a card at random in P2.s hand: Secret Bear/.test(e.text)));
  check('no draw yet', hand(t) === h);
  t.autoPass = true; t.end(0);
  check('draws at the next turn\u2019s upkeep', hand(t) === h + 1, `${h} ${hand(t)}`);
}

section('Nine-Lives Familiar');
const FAM = card('Nine-Lives Familiar', 'Creature — Cat', 'This creature enters with eight revival counters on it if you cast it.\nWhen this creature dies, if it had a revival counter on it, return it to the battlefield with one fewer revival counter on it at the beginning of the next end step.', { p: '1', t: '1' });
{
  const t = base(); main(t);
  const { c } = cast(t, FAM);
  const on = bf(t, 0).find(x => x.instanceId === c.instanceId);
  check('cast: eight revival counters', on?.counters?.revival === 8, JSON.stringify(on?.counters));
  die(t, on);
  check('dies: stays in the graveyard until the end step', has(gy(t), c));
  endStep(t);
  const back = bf(t, 0).find(x => x.instanceId === c.instanceId);
  check('returns with seven', back?.counters?.revival === 7, JSON.stringify(back?.counters));
  die(t, back); endStep(t);
  check('returns with six', bf(t, 0).find(x => x.instanceId === c.instanceId)?.counters?.revival === 6);
}
{
  const t = base(); main(t);
  const c = mk(t, 0, 'battlefield', FAM);
  die(t, c); endStep(t);
  check('no counter (not cast): stays dead', has(gy(t), c) && !has(bf(t, 0), c));
}

section('Court of Ambition');
const COURT = 'When this enchantment enters, you become the monarch.\nAt the beginning of your upkeep, each opponent loses 3 life unless they discard a card. If you\'re the monarch, instead each opponent loses 6 life unless they discard two cards.';
{
  const t = base(); perm(t, 0, 'Court of Ambition', 'Enchantment', COURT);
  give(t, 1, 'A'); const l = life(t, 1);
  upkeep(t, 0, ans(/^Lose/));
  check('not monarch, chooses life: loses 3', life(t, 1) === l - 3 && hand(t, 1) === 1, `${l} ${life(t, 1)}`);
  upkeep(t, 0, ans(/^Discard/));
  check('discards one instead', life(t, 1) === l - 3 && hand(t, 1) === 0, `${life(t, 1)} ${hand(t, 1)}`);
}
{
  const t = base(); perm(t, 0, 'Court of Ambition', 'Enchantment', COURT);
  t.P(0).statuses = ['Monarch'];
  give(t, 1, 'A'); const l = life(t, 1);
  upkeep(t, 0);
  check('monarch, one card only: loses 6, keeps the card', life(t, 1) === l - 6 && hand(t, 1) === 1, `${l} ${life(t, 1)} ${hand(t, 1)}`);
  give(t, 1, 'B'); give(t, 1, 'C');
  upkeep(t, 0, ans(/^Discard/));
  check('monarch: discards two', life(t, 1) === l - 6 && hand(t, 1) === 1, `${life(t, 1)} ${hand(t, 1)}`);
}

section("Ral, Crackling Wit -10");
{
  const t = base(); main(t);
  const r = fx(t, 'Draw three cards. You get an emblem with "Instant and sorcery spells you cast have storm."', 'Ral, Crackling Wit');
  check('compiles', r.supported);
  check('emblem and three cards', (t.P(0).emblems || []).length === 1 && hand(t) === 3, `${hand(t)}`);
  const n = hand(t);
  cast(t, card('Test Bolt', 'Instant', 'Draw a card.'), undefined);
  check('first spell of the turn: no copies', hand(t) === n + 1, `${n} ${hand(t)}`);
  cast(t, card('Test Zap', 'Instant', 'Draw a card.'), undefined);
  check('second instant has storm: one copy', hand(t) === n + 3, `${n} ${hand(t)}`);
  const m = hand(t);
  cast(t, BEAR('Storm Bear'));
  check('creature spells do not storm', (t.game.stack || []).length === 0 && named(t, 0, 'Storm Bear').length === 1 && hand(t) === m);
}

section('Professor Onyx -8');
{
  const t = base(); main(t);
  give(t, 1, 'A'); give(t, 1, 'B');
  const l = life(t, 1);
  const w = perm(t, 0, 'Professor Onyx', 'Legendary Planeswalker — Liliana', "−8: Each opponent may discard a card. If they don't, they lose 3 life. Repeat this process six more times.", { loyalty: '8' }); w.counters = { loyalty: 8 };
  const r = activate(t, w, /opponent/);
  check('activates', r.ok, r.error);
  check('seven rounds: discards two cards (chosen first), loses 15', life(t, 1) === l - 15 && hand(t, 1) === 0, `${l} ${life(t, 1)} ${hand(t, 1)}`);
  check('you lose nothing', life(t, 0) === 40);
}

section('Oblivion Sower');
{
  const t = base(); main(t);
  const old = mk(t, 1, 'exile', card('Old Isle', 'Land'));
  const cards = top(t, 1, [card('Top Isle', 'Land'), BEAR('X1'), card('Top Peak', 'Land'), BEAR('X2')]);
  const sow = card('Oblivion Sower', 'Creature — Eldrazi', 'When you cast this spell, target opponent exiles the top four cards of their library, then you may put any number of land cards that player owns from exile onto the battlefield under your control.', { p: '5', t: '8' });
  cast(t, sow, d => d.options?.find(o => o.label === 'P2')?.id);
  check('the three lands of theirs come to your battlefield', ['Old Isle', 'Top Isle', 'Top Peak'].every(n => named(t, 0, n).length === 1), bf(t, 0).map(c => def(t, c)).join(','));
  check('the other two stay exiled', t.P(1).deck.exile.length === 2);
}

section('Settle the Wreckage');
{
  const t = base(); main(t);
  const a = creature(t, 1, 'Attacker', 2, 2), b = creature(t, 1, 'Also', 2, 2), idle = creature(t, 1, 'Idle', 2, 2);
  t.game.combatState = { attackers: [{ instanceId: a.instanceId }, { instanceId: b.instanceId }], defenders: [], blocks: {} };
  top(t, 1, [card('Plains A', 'Basic Land — Plains'), card('Plains B', 'Basic Land — Plains'), card('Plains C', 'Basic Land — Plains')]);
  sorcery(t, 'Settle the Wreckage', 'Exile all attacking creatures target player controls. That player may search their library for that many basic land cards, put those cards onto the battlefield tapped, then shuffle.');
  check('attackers exiled, others stay', !has(bf(t, 1), a) && !has(bf(t, 1), b) && has(bf(t, 1), idle), bf(t, 1).map(c => def(t, c)).join(','));
  const lands = bf(t, 1).filter(c => /^Plains/.test(def(t, c)));
  check('two basic lands, tapped', lands.length === 2 && lands.every(c => c.tapped), `${lands.length}`);
}

section('Druid of Purification');
{
  const t = base(); main(t);
  const mine = perm(t, 0, 'My Relic', 'Artifact', ''), a = perm(t, 1, 'Their Relic', 'Artifact', ''), b = perm(t, 1, 'Their Charm', 'Enchantment', ''), c = perm(t, 1, 'Their Other', 'Artifact', '');
  const d = perm(t, 0, 'Druid of Purification', 'Creature — Human Druid', 'When this creature enters, starting with you, each player may choose an artifact or enchantment you don\'t control. Destroy each permanent chosen this way.', { p: '2', t: '2' });
  enter(t, d);
  check('one pick each, both of theirs', has(bf(t, 0), mine) && [a, b, c].filter(x => has(bf(t, 1), x)).length === 1, bf(t, 1).map(x => def(t, x)).join(','));
}

section('Slaughter the Strong');
{
  const t = base(); main(t);
  creature(t, 0, 'Big', 5, 5); const s1 = creature(t, 0, 'Two', 2, 2), s2 = creature(t, 0, 'Two2', 2, 2), s3 = creature(t, 0, 'Three', 3, 3);
  creature(t, 1, 'Huge', 7, 7); creature(t, 1, 'One', 1, 1);
  sorcery(t, 'Slaughter the Strong', 'Each player chooses any number of creatures they control with total power 4 or less, then sacrifices all other creatures they control.');
  check('yours: kept total power 4 or less', bf(t, 0).length === 2 && has(bf(t, 0), s1) && has(bf(t, 0), s2), bf(t, 0).map(x => def(t, x)).join(','));
  check('theirs: the big one is sacrificed', bf(t, 1).length === 1 && def(t, bf(t, 1)[0]) === 'One');
}

section('Agitator Ant');
{
  const t = base(); main(t);
  const mine = creature(t, 0, 'Mine', 2, 2), theirs = creature(t, 1, 'Theirs', 2, 2);
  const ant = perm(t, 0, 'Agitator Ant', 'Creature — Insect', 'At the beginning of your end step, each player may put two +1/+1 counters on a creature they control. Goad each creature that had counters put on it this way.', { p: '2', t: '2' });
  endStep(t, 0, d => d.options?.find(o => /^(Mine|Theirs)$/.test(o.label))?.id);
  const m = bf(t, 0).find(c => c.instanceId === mine.instanceId), th = bf(t, 1).find(c => c.instanceId === theirs.instanceId);
  check('both got counters and are goaded', m.counters['+1/+1'] === 2 && th.counters['+1/+1'] === 2 && JSON.stringify(th).includes('goad'), JSON.stringify(th));
}

done();
