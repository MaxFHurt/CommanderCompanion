// Phase 15 batch 48 (agent C): Minion Reflector, Worzel (Scryb Sprites), Okoye / Maeve ("that creature attacks … this turn").   node tests/node/b247.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard, definitionFor } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers, resolveTrigger } from '../../src/engine/triggers.js';
import { castModes } from '../../src/game/casting.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { effectivePower, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b247-def-${++uid}`;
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
const bf = (t, i) => t.P(i).deck.battlefield;
const PID = (t, i) => t.P(i).playerId;
const creature = (t, i, name, p = 2, tt = 2, text = '') => mk(t, i, 'battlefield', SC(name, 'Creature — Bear', text, { p, t: tt }));
const drain = G => { for (const row of G.pendingTriggers.splice(0)) resolveTrigger(G, row, triggerBindings(G, row)); };

section('Worzel: Create ten Scryb Sprites tokens');
{
  const r = comp('Create ten Scryb Sprites tokens.');
  check('compiles', r.supported && r.effects.length === 1, JSON.stringify(r));
  const t = base(); const n0 = bf(t, 0).length; run(t, 'Create ten Scryb Sprites tokens.');
  const toks = bf(t, 0).slice(n0);
  check('ten tokens', toks.length === 10, String(toks.length));
  const d = t.game.cardDefinitions[toks[0].definitionId];
  check('1/1 green Faerie with flying, named Scryb Sprites', d.name === 'Scryb Sprites' && /Faerie/.test(d.typeLine) && /Creature/.test(d.typeLine) && (d.keywords || []).some(k => /flying/i.test(k)) && Number(d.power) === 1 && Number(d.toughness) === 1 && (d.colors || []).includes('G'), JSON.stringify(d));
}

section('Minion Reflector: copy with haste, sacrificed at the end step');
{
  const txt = 'Create a token that\'s a copy of that creature, except it has haste and "At the beginning of the end step, sacrifice this permanent."';
  const r = comp(txt);
  check('compiles', r.supported && r.effects[0].kind === 'copy-of' && r.effects[0].haste && r.effects[1].kind === 'delay', JSON.stringify(r));
  check('quoted trigger of another wording stays by hand', !comp('Create a token that\'s a copy of that creature, except it has haste and "At the beginning of the end step, draw a card."').supported);
  const t = base(); const G = t.game;
  const bear = creature(t, 0, 'Bear Cub', 3, 3), other = creature(t, 0, 'Other', 1, 1);
  const n0 = bf(t, 0).length;
  applyEffects(G, PID(t, 0), r.effects, { sourceId: null, eventCard: bear.instanceId });
  const made = bf(t, 0).filter(c => c.token && c.definitionId === bear.definitionId || (c.token && /Bear Cub/.test(definitionFor(G, c)?.name || '')));
  check('one token copy of the entering creature', made.length === 1 && bf(t, 0).length === n0 + 1, String(made.length));
  check('the copy has haste', made[0] && hasKeyword(made[0], definitionFor(G, made[0]), 'haste', G));
  const rows = queueTriggers(G, { type: 'end-step', playerId: PID(t, 0) });
  check('a delayed trigger comes due at the end step', rows.length === 1);
  applyEffects(G, PID(t, 0), rows[0].compiled.effects, { sourceId: null });
  check('at the end step the token is sacrificed; the original and others stay', !bf(t, 0).includes(made[0]) && bf(t, 0).includes(bear) && bf(t, 0).includes(other));
}

section('Okoye: "Whenever that creature attacks the monarch this turn, it gains double strike and trample"');
{
  const txt = 'Put a +1/+1 counter on target creature. Whenever that creature attacks the monarch this turn, it gains double strike and trample until end of turn.';
  const r = comp(txt);
  check('compiles', r.supported && r.effects[1].kind === 'b128C-watch' && r.effects[1].atWho === 'monarch', JSON.stringify(r.unsupported));
  const mkT = () => { const t = base(); const G = t.game; const a = creature(t, 0, 'A', 2, 2), b = creature(t, 0, 'B', 2, 2); applyEffects(G, PID(t, 0), r.effects, { sourceId: null, [r.requirements[0].bind]: a.instanceId }); return { t, G, a, b }; };
  const kw = (G, c, k) => hasKeyword(c, definitionFor(G, c), k, G);
  { // attacks the monarch: gets it
    const { t, G, a } = mkT(); t.P(1).statuses = ['Monarch'];
    queueTriggers(G, { type: 'attacks', sourceId: a.instanceId, controllerId: PID(t, 0), defenderId: PID(t, 1) }); drain(G);
    check('target counter put on', a.counters?.['+1/+1'] === 1);
    check('attacking the monarch: double strike and trample', kw(G, a, 'double strike') && kw(G, a, 'trample'));
  }
  { // attacks a player who is not the monarch
    const { t, G, a } = mkT(); t.P(0).statuses = ['Monarch'];
    queueTriggers(G, { type: 'attacks', sourceId: a.instanceId, controllerId: PID(t, 0), defenderId: PID(t, 1) }); drain(G);
    check('attacking a non-monarch: nothing', !kw(G, a, 'double strike') && !kw(G, a, 'trample'));
  }
  { // a different creature attacks the monarch
    const { t, G, a, b } = mkT(); t.P(1).statuses = ['Monarch'];
    queueTriggers(G, { type: 'attacks', sourceId: b.instanceId, controllerId: PID(t, 0), defenderId: PID(t, 1) }); drain(G);
    check('another creature attacking the monarch: nothing', !kw(G, b, 'double strike') && !kw(G, a, 'double strike'));
  }
  { // attacking the monarch's planeswalker is not attacking the monarch
    const { t, G, a } = mkT(); t.P(1).statuses = ['Monarch'];
    queueTriggers(G, { type: 'attacks', sourceId: a.instanceId, controllerId: PID(t, 0), defenderId: PID(t, 1), targetId: 'pw1' }); drain(G);
    check('attacking a planeswalker of the monarch: nothing', !kw(G, a, 'double strike'));
  }
  { // next turn it is over
    const { t, G, a } = mkT(); t.P(1).statuses = ['Monarch']; G.turnNumber += 1;
    queueTriggers(G, { type: 'attacks', sourceId: a.instanceId, controllerId: PID(t, 0), defenderId: PID(t, 1) }); drain(G);
    check('a later turn: nothing', !kw(G, a, 'double strike'));
  }
}

section('Maeve: "Goad target creature. Whenever that creature attacks one of your opponents this turn, you draw a card."');
{
  const r = comp('Goad target creature. Whenever that creature attacks one of your opponents this turn, you draw a card.');
  check('compiles', r.supported && r.effects[1].kind === 'b128C-watch' && r.effects[1].atWho === 'opp', JSON.stringify(r.unsupported));
  const mkT = () => { const t = base(); const G = t.game; const a = creature(t, 1, 'Goaded', 2, 2); applyEffects(G, PID(t, 0), r.effects, { sourceId: null, [r.requirements[0].bind]: a.instanceId }); return { t, G, a }; };
  { const { t, G, a } = mkT(); const h = hand(t);
    queueTriggers(G, { type: 'attacks', sourceId: a.instanceId, controllerId: PID(t, 1), defenderId: PID(t, 0) }); drain(G);
    check('attacking me (not one of my opponents): no draw', hand(t) === h); }
  { const { t, G, a } = mkT(); const h = hand(t); G.players.push({ ...structuredClone(G.players[1]), playerId: 'p3', displayName: 'Third' });
    queueTriggers(G, { type: 'attacks', sourceId: a.instanceId, controllerId: PID(t, 1), defenderId: 'p3' }); drain(G);
    check('attacking another opponent of mine: I draw a card', hand(t) === h + 1, `${h} -> ${hand(t)}`);
    queueTriggers(G, { type: 'attacks', sourceId: a.instanceId, controllerId: PID(t, 1), defenderId: 'p3', targetId: 'pw' }); drain(G);
    check('attacking that opponent\'s planeswalker: no draw', hand(t) === h + 1); }
}
section('Infernal Vessel: returns once with two +1/+1 counters, as a Demon');
{
  const text = "When this creature dies, if it wasn't a Demon, return it to the battlefield under its owner's control with two +1/+1 counters on it. It's a Demon in addition to its other types.";
  const r = comp("If it wasn't a Demon, return it to the battlefield under its owner's control with two +1/+1 counters on it. It's a Demon in addition to its other types.");
  check('compiles', r.supported && r.effects[0].kind === 'b158C-guard-not-type', JSON.stringify(r.unsupported));
  check('a different type word stays by hand', !comp("If it wasn't a Demon, return it to the battlefield under its owner's control with two +1/+1 counters on it. It's an Angel in addition to its other types.").supported);
  const t = base(); const G = t.game;
  const v = mk(t, 0, 'battlefield', SC('Infernal Vessel', 'Creature — Human Cleric', text, { p: 2, t: 2 }));
  const kill = () => { const cur = bf(t, 0).find(c => c.definitionId === v.definitionId); applyEffects(G, PID(t, 0), comp('Destroy target creature.').effects, { sourceId: null, target0: cur.instanceId, onEvent: e => queueTriggers(G, e) }); drain(G); };
  kill();
  let now = bf(t, 0).find(c => c.definitionId === v.definitionId);
  check('first death: it returns', !!now);
  check('with two +1/+1 counters', now && now.counters?.['+1/+1'] === 2, JSON.stringify(now?.counters));
  check('and it is a Demon', now && /\bDemon\b/.test(definitionFor(G, now)?.typeLine || ''), definitionFor(G, now)?.typeLine);
  kill();
  now = bf(t, 0).find(c => c.definitionId === v.definitionId);
  check('second death (it was a Demon): it stays dead', !now && t.P(0).deck.graveyard.some(c => c.definitionId === v.definitionId));
}
section('Venerated Loxodon / Zephyr Singer: "each creature that convoked it"');
{
  const text = 'Convoke (Your creatures can help cast this spell. Each creature you tap while casting this spell pays for {1} or one mana of that creature\'s color.)\nWhen this creature enters, put a +1/+1 counter on each creature that convoked it.';
  check('compiles', comp('Put a +1/+1 counter on each creature that convoked it.').supported && comp('Put a flying counter on each creature that convoked it.').supported);
  check('"each creature that convoked this spell" in another form stays by hand', !comp('Put a +1/+1 counter on each creature that convoked it and draw a card.').supported);
  const t = base(); t.autoPass = true; const G = t.game;
  for (let k = 0; k < 2; k++) t.give(0, 'Forest', 'battlefield');
  const a = creature(t, 0, 'Convoker A', 1, 1), b = creature(t, 0, 'Convoker B', 1, 1), idle = creature(t, 0, 'Idle', 1, 1);
  const ox = mk(t, 0, 'hand', { ...SC('Test Loxodon', 'Creature — Elephant Cleric', text, { p: 4, t: 4, colors: ['G'] }), mana_cost: '{2}{G}', cmc: 3 });
  G.activePlayerId = PID(t, 0); G.phase = 'precombat-main';
  const r = t.try(0, { type: 'play', instanceId: ox.instanceId });
  for (let guard = 0; guard < 25 && t.decision(); guard++) { const d = t.decision(); const open = (d.options || []).filter(o => !o.disabled); t.ctl.dispatch({ type: 'answer', key: d.key, value: d.kind === 'confirm' ? true : open[0]?.id }, { playerId: d.playerId, isHost: false }); }
  for (let g = 0; g < 10 && ((G.stack || []).length || G.pendingTriggers?.length); g++) { t.passAll(); drain(G); }
  const onBf = bf(t, 0).find(c => c.instanceId === ox.instanceId); if (process.env.DBG) console.log('DBG', JSON.stringify({ conv: onBf?.convokedB158C, ids: [a, b, idle].map(c => c.instanceId), notes: G.log?.slice(-6) }));
  check('cast and resolved (' + JSON.stringify(r.ok ? 'ok' : r) + ')', !!onBf);
  const tapped = [a, b, idle].filter(c => c.tapped);
  const cnt = c => Number(c.counters?.['+1/+1'] || 0);
  check('creatures tapped for convoke got a counter; the others did not', tapped.length >= 1 && [a, b, idle].every(c => (c.tapped ? cnt(c) === 1 : cnt(c) === 0)), JSON.stringify([a, b, idle].map(c => [c.tapped, cnt(c)])));
  check('the permanent itself got none', !onBf || cnt(onBf) === 0);
}
done();
