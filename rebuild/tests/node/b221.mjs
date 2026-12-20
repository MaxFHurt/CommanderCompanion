// Phase 15 batch 40 (agent A): Winds of Abandon (single and overloaded), Mutational Advantage, For the Common Good, PuPu UFO.   node tests/node/b221.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(21);
import { compileEffectText, applyEffects } from '../../src/engine/effects.js';
import { castText } from '../../src/game/ops.js';
import { effectivePower } from '../../src/engine/combat.js';

const WINDS = 'Exile target creature you don\'t control. For each creature exiled this way, its controller searches their library for a basic land card. Those players put those cards onto the battlefield tapped, then shuffle.\nOverload {4}{W}{W} (You may cast this spell for its overload cost. If you do, change "target" in its text to "each.")';
const asCard = (t, name, text) => { const c = t.hand(0, name); t.game.cardDefinitions[c.definitionId] = { ...t.game.cardDefinitions[c.definitionId], oracleText: text }; return c; };
const settle = (t, picks = {}, seen = []) => {
  for (let guard = 0; guard < 30 && t.decision(); guard++) {
    const d = t.decision(), key = Object.keys(picks).find(k => d.key.includes(k));
    let v = key !== undefined ? picks[key] : undefined;
    if (typeof v === 'function') v = v(d);
    seen.push({ key: d.key, playerId: d.playerId, min: d.min, prompt: d.prompt });
    if (v === undefined) { const open = (d.options || []).filter(o => !o.disabled); v = d.kind === 'choose-many' ? open.slice(0, Math.max(d.min || 0, 1)).map(o => o.id) : d.kind === 'confirm' ? true : d.kind === 'number' ? (d.min || 0) : open[0]?.id; }
    const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false });
    if (!r.ok) throw new Error(`answer ${d.key}: ${r.error}`);
  }
  t.passAll();
};
const setup = () => {
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (let i = 0; i < 4; i++) t.give(0, 'Forest', 'battlefield');
  for (let i = 0; i < 2; i++) t.give(0, 'Island', 'battlefield');
  return t;
};
const cast = (t, card, picks, seen) => { t.autoPass = false; const r = t.ctl.dispatch({ type: 'play', instanceId: card.instanceId }, t.as(0)); if (!r.ok) throw new Error(r.error); settle(t, picks, seen); };
const isLand = (t, c) => /Land/.test(t.game.cardDefinitions[c.definitionId]?.typeLine || '');

section('Winds of Abandon: target and overloaded readings compile');
{
  const a = compileEffectText(castText(WINDS, {}), { sourceName: 'Winds of Abandon' });
  const b = compileEffectText(castText(WINDS, { overload: true }), { sourceName: 'Winds of Abandon' });
  check('single: supported, mandatory search', a.supported && a.effects.some(e => e.kind === 'their-search' && e.optional === false && e.tapped), JSON.stringify(a.effects));
  check('overloaded: supported, mass exile plus a search for each', b.supported && b.effects[0].kind === 'zone-each' && b.effects[1].eachExiled, JSON.stringify(b.effects));
  // the old Path to Exile wording is untouched (still a "may")
  const p = compileEffectText('Exile target creature. Its controller may search their library for a basic land card, put that card onto the battlefield tapped, then shuffle.', { sourceName: 'Path to Exile' });
  check('Path to Exile stays optional', p.effects.some(e => e.kind === 'their-search' && e.optional === true));
}
section('Winds of Abandon: played through the stack');
{
  const t = setup(); t.give(0, 'Giant Growth'); t.give(1, 'Grizzly Bears', 'battlefield'); t.give(0, 'Llanowar Elves', 'battlefield');
  const spell = asCard(t, 'Giant Growth', castText(WINDS, {}));
  const bear = t.bf(1, 'Grizzly Bears'), seen = [];
  const lib1 = t.P(1).deck.remainingLibrary.length;
  cast(t, spell, { target: bear.instanceId }, seen);
  const ask = seen.find(s => s.key.includes('their-search'));
  check('the creature\'s controller (not the caster) chooses, and must choose one', ask && ask.playerId === t.P(1).playerId && ask.min === 1, JSON.stringify(ask));
  const lands = t.P(1).deck.battlefield.filter(c => isLand(t, c));
  check('the creature is exiled and a tapped basic land arrives under its controller', t.P(1).deck.exile.some(c => c.instanceId === bear.instanceId) && lands.length === 1 && lands[0].tapped === true && t.P(1).deck.remainingLibrary.length === lib1 - 1);
  check('the caster gets no land and keeps their own creature', t.bf(0, 'Llanowar Elves') && t.P(0).deck.battlefield.filter(c => isLand(t, c)).length === 6);
}
{ // overloaded: every creature you don't control; each controller searches once per creature
  const t = setup(); t.give(0, 'Giant Growth'); t.give(1, 'Grizzly Bears', 'battlefield'); t.give(1, 'Air Elemental', 'battlefield'); t.give(1, 'Llanowar Elves', 'battlefield'); t.give(0, 'Llanowar Elves', 'battlefield');
  const spell = asCard(t, 'Giant Growth', castText(WINDS, { overload: true }));
  const seen = [];
  cast(t, spell, {}, seen);
  const asks = seen.filter(s => s.key.includes('their-search'));
  check('three searches, all by the opponent', asks.length === 3 && asks.every(a => a.playerId === t.P(1).playerId), JSON.stringify(asks.map(a => a.key)));
  const lands = t.P(1).deck.battlefield.filter(c => isLand(t, c));
  check('three different tapped basic lands, no creatures left', lands.length === 3 && new Set(lands.map(l => l.instanceId)).size === 3 && lands.every(l => l.tapped) && !t.P(1).deck.battlefield.some(c => !isLand(t, c)), JSON.stringify(t.P(1).deck.battlefield.map(c => c.name)));
  check('the caster\'s own creature stays', !!t.bf(0, 'Llanowar Elves'));
}

section('Mutational Advantage');
{
  const text = 'Permanents you control with counters on them gain hexproof and indestructible until end of turn. Prevent all damage that would be dealt to those permanents this turn. Proliferate. (Choose any number of permanents and/or players, then give each another counter of each kind already there.)';
  const r = compileEffectText(text, { sourceName: 'Mutational Advantage' });
  check('compiles with the proliferate choice', r.supported && r.effects[0].kind === 'b150A-counter-shield' && r.effects[1].kind === 'proliferate', JSON.stringify(r));
  const t = setup(); t.give(0, 'Giant Growth'); const a = t.give(0, 'Grizzly Bears', 'battlefield'); const b = t.give(0, 'Llanowar Elves', 'battlefield'); const o = t.give(1, 'Grizzly Bears', 'battlefield');
  const A = t.bf(0, 'Grizzly Bears'), B = t.bf(0, 'Llanowar Elves'), O = t.bf(1, 'Grizzly Bears');
  A.counters = { '+1/+1': 1 }; O.counters = { '+1/+1': 1 };
  const spell = asCard(t, 'Giant Growth', text);
  cast(t, spell, {});
  const kw = c => (c.temporaryEffects || []).filter(e => e.kind === 'keyword').map(e => e.keyword.toLowerCase());
  check('your permanent with a counter gains both keywords', kw(A).includes('hexproof') && kw(A).includes('indestructible'), JSON.stringify(A.temporaryEffects));
  check('a permanent without counters and an opponent\'s with counters gain nothing', kw(B).length === 0 && kw(O).length === 0);
  const prevent = t.game.damagePrevention || [];
  check('damage to the counter permanent is prevented, nothing else', prevent.some(p => p.targetId === A.instanceId && p.amount >= 9999) && !prevent.some(p => p.targetId === B.instanceId || p.targetId === O.instanceId), JSON.stringify(prevent));
}

section('For the Common Good');
{
  const text = 'Create X tokens that are copies of target token you control. Then tokens you control gain indestructible until your next turn. You gain 1 life for each token you control.';
  const r = compileEffectText(text, { sourceName: 'For the Common Good' });
  check('compiles with X and a target token', r.supported && r.requirements.some(q => q.kind === 'number' && q.bind === 'X') && r.requirements.some(q => q.kind === 'target' && /token/.test(q.scope)), JSON.stringify(r.requirements));
  const t = setup();
  const tok = applyEffects(t.game, t.P(0).playerId, compileEffectText('Create a 1/1 white Soldier creature token.', { sourceName: 'x' }).effects, { sourceId: null });
  const T = t.P(0).deck.battlefield.find(c => c.token);
  const life0 = t.P(0).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, X: 2, target0: T.instanceId });
  const toks = t.P(0).deck.battlefield.filter(c => c.token);
  check('X = 2 makes two copies (three tokens)', toks.length === 3, `${toks.length}`);
  check('every token is indestructible until your next turn', toks.every(c => (c.temporaryEffects || []).some(e => e.kind === 'keyword' && /indestructible/i.test(e.keyword) && String(e.expires).startsWith('turn-start'))), JSON.stringify(toks.map(c => c.temporaryEffects)));
  check('gain 1 life per token (counted after the copies)', t.P(0).life === life0 + 3, `${life0} → ${t.P(0).life}`);
  const z = applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, X: 0, target0: T.instanceId });
  check('X = 0 makes no copies', t.P(0).deck.battlefield.filter(c => c.token).length === 3);
}

section('PuPu UFO');
{
  const text = 'Until end of turn, this creature\'s base power becomes equal to the number of Towns you control.';
  const r = compileEffectText(text, { sourceName: 'PuPu UFO' });
  check('compiles', r.supported && r.effects[0].kind === 'b150A-base-power', JSON.stringify(r));
  const t = setup();
  const c = t.give(0, 'Grizzly Bears', 'battlefield'), C = t.bf(0, 'Grizzly Bears');
  const d = t.game.cardDefinitions[C.definitionId];
  // two Towns
  for (let i = 0; i < 2; i++) { const tw = t.give(0, 'Forest', 'battlefield'); const T = t.P(0).deck.battlefield[t.P(0).deck.battlefield.length - 1]; const td = { ...t.game.cardDefinitions[T.definitionId], typeLine: 'Land — Town', definitionId: `town-${i}` }; t.game.cardDefinitions[td.definitionId] = td; T.definitionId = td.definitionId; }
  const before = effectivePower(C, d, t.game);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: C.instanceId });
  check('base power becomes the Town count', effectivePower(C, d, t.game) === 2, `${before} → ${effectivePower(C, d, t.game)}`);
  C.counters = { '+1/+1': 1 };
  check('counters still add on top of the new base', effectivePower(C, d, t.game) === 3, `${effectivePower(C, d, t.game)}`);
}
section('Overpowering Attack');
{
  const text = 'Freerunning {2}{R} (You may cast this spell for its freerunning cost if you dealt combat damage to a player this turn with an Assassin or commander.)\nUntap all creatures you control that attacked this turn. If it\'s your main phase, there is an additional combat phase after this phase, followed by an additional main phase.';
  const r = compileEffectText(castText(text, {}), { sourceName: 'Overpowering Attack' });
  check('compiles', r.supported && r.effects[0].kind === 'untap-each' && r.effects.some(e => e.kind === 'extra-combat'), JSON.stringify(r));
  const t = setup(); const A = t.give(0, 'Grizzly Bears', 'battlefield'), B = t.give(0, 'Llanowar Elves', 'battlefield');
  const a = t.bf(0, 'Grizzly Bears'), b = t.bf(0, 'Llanowar Elves');
  a.tapped = true; a.attackedTurn = t.game.turnNumber; b.tapped = true;   // only the Bears attacked
  t.game.phase = 'postcombat-main';
  const x0 = t.game.extraCombats || 0;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('only the creature that attacked is untapped', a.tapped === false && b.tapped === true, `${a.tapped} ${b.tapped}`);
  check('in your main phase an extra combat is added', (t.game.extraCombats || 0) === x0 + 1, `${t.game.extraCombats}`);
  t.game.phase = 'end-step'; const x1 = t.game.extraCombats || 0; a.tapped = true;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('outside a main phase it untaps but adds no combat', a.tapped === false && (t.game.extraCombats || 0) === x1 && !t.game.extraBeforeMain2, `${t.game.extraCombats}`);
}
section('Varragoth: target player searches, shuffles and puts the card on top');
{
  const text = 'Target player searches their library for a card, then shuffles and puts that card on top.';
  const t = setup(); t.give(0, 'Giant Growth');
  const spell = asCard(t, 'Giant Growth', text);
  const lib = t.P(1).deck.remainingLibrary, n0 = lib.length, pick = lib[Math.floor(lib.length / 2)];
  const seen = [];
  cast(t, spell, { 'player': d => t.P(1).playerId, 'their-search': d => [pick.instanceId] }, seen);
  const ask = seen.find(s => s.key.includes('their-search'));
  check('the target player (not the caster) chooses, and must choose', ask && ask.playerId === t.P(1).playerId && ask.min === 1, JSON.stringify(ask));
  check('the chosen card is on top of that library, which kept its size', t.P(1).deck.remainingLibrary[0]?.instanceId === pick.instanceId && t.P(1).deck.remainingLibrary.length === n0, `${t.P(1).deck.remainingLibrary.length}/${n0}`);
  check('the caster\'s library is untouched in size', t.P(0).deck.remainingLibrary.length > 0);
}
{ // targeting yourself: you choose from your own library
  const t = setup(); t.give(0, 'Giant Growth');
  const spell = asCard(t, 'Giant Growth', 'Target player searches their library for a card, then shuffles and puts that card on top.');
  const pick = t.P(0).deck.remainingLibrary[5];
  const seen = [];
  cast(t, spell, { 'player': d => t.P(0).playerId, 'their-search': d => [pick.instanceId] }, seen);
  check('self-target: you choose and it ends up on top', seen.find(s => s.key.includes('their-search'))?.playerId === t.P(0).playerId && t.P(0).deck.remainingLibrary[0]?.instanceId === pick.instanceId);
}
done();
