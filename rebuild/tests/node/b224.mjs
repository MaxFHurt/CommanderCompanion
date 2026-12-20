// Phase 15 batch 41, agent A (rules long tail, second pass): new wordings from src/engine/effects-b151A.js, each played through the real engine.
//   node tests/node/b224.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(224);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { queueTriggers, resolveTrigger } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { effectivePower, effectiveToughness, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.mana || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b224-def-${++uid}`;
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
const bf = (t, i = 0) => t.P(i).deck.battlefield;
const gy = (t, i = 0) => t.P(i).deck.graveyard;
const handN = t => t.P(0).deck.hand.length;
const defOf = (t, c) => t.game.cardDefinitions[c.definitionId];
const tokens = (t, i = 0) => bf(t, i).filter(c => c.token || /^token:/.test(c.definitionId));

// ---------------------------------------------------------------- Court of Ardenvale
section('Court of Ardenvale: the monarch gets the card on the battlefield, anyone else in hand');
{
  const txt = "Return target permanent card with mana value 3 or less from your graveyard to your hand. If you're the monarch, return that permanent card to the battlefield instead.";
  check('compiles', comp(txt).supported && comp(txt).effects[0].kind === 'b151A-return-monarch', JSON.stringify(comp(txt)));
  check('a different "instead" is not read', !comp("Return target permanent card with mana value 3 or less from your graveyard to your hand. If you're the monarch, return that permanent card to the battlefield tapped instead.").supported);
  for (const monarch of [false, true]) {
    const t = base(); const c = mk(t, 0, 'graveyard', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
    if (monarch) t.P(0).statuses = ['Monarch'];
    const h0 = handN(t);
    run(t, txt, { grave0: c.instanceId });
    check(`${monarch ? 'monarch' : 'not the monarch'}: ${monarch ? 'on the battlefield' : 'in hand'}`, monarch ? bf(t).some(x => x.instanceId === c.instanceId) && handN(t) === h0 : t.P(0).deck.hand.some(x => x.instanceId === c.instanceId) && !bf(t).some(x => x.instanceId === c.instanceId));
    check(`${monarch ? 'monarch' : 'not the monarch'}: gone from the graveyard`, !gy(t).some(x => x.instanceId === c.instanceId));
  }
}

// ---------------------------------------------------------------- Determined Iteration
section('Determined Iteration: populate, the new token has haste and is sacrificed at the end step');
{
  const txt = 'Populate. The token created this way gains haste. Sacrifice it at the beginning of the next end step.';
  check('compiles', comp(txt).supported && comp(txt).effects.length === 3);
  const t = base(); const tok = mk(t, 0, 'battlefield', SC('Goblin', 'Token Creature — Goblin', '', { p: 1, t: 1 })); tok.token = true;
  const n0 = bf(t).length; const r = comp(txt);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, choice0: tok.instanceId });
  check('one new token', bf(t).length === n0 + 1, `${n0} -> ${bf(t).length}`);
  const nw = bf(t).find(c => c.instanceId !== tok.instanceId);
  check('the new token (not the old one) has haste', !!nw && hasKeyword(nw, defOf(t, nw), 'Haste'), JSON.stringify(bf(t).map(c => [defOf(t, c)?.name, c.temporaryEffects])));
  check('the old token has no haste grant', !(tok.temporaryEffects || []).some(e => e.keyword === 'Haste'));
  check('a delayed sacrifice is set', (t.game.delayedTriggers || []).length >= 1, JSON.stringify(t.game.delayedTriggers));
}

// ---------------------------------------------------------------- Restless Cottage
section('Restless Cottage: a Food token and exile up to one target card from a graveyard');
{
  const txt = 'Create a Food token and exile up to one target card from a graveyard.';
  check('compiles', comp(txt).supported && comp(txt).effects.length === 2 && comp(txt).requirements.length === 1);
  check('a Treasure and a battlefield exile are not merged', !comp('Create a Food token and exile target creature.').supported || comp('Create a Food token and exile target creature.').effects.every(e => e.kind !== 'move-zone' || e.bind !== 'grave0'));
  const t = base(); const c = mk(t, 1, 'graveyard', SC('Bolt', 'Instant'));
  run(t, txt, { grave0: c.instanceId });
  check('a Food was made', tokens(t).some(x => /Food/.test(defOf(t, x)?.typeLine || defOf(t, x)?.name || '')), JSON.stringify(tokens(t).map(x => defOf(t, x)?.name)));
  check('the opponent card is exiled', t.P(1).deck.exile.some(x => x.instanceId === c.instanceId) && !gy(t, 1).some(x => x.instanceId === c.instanceId));
  const t2 = base(); run(t2, txt, {});
  check('no target chosen: still a Food, nothing else happens', tokens(t2).length === 1);
}

// ---------------------------------------------------------------- Mind's Desire
section("Mind's Desire: shuffle, exile the top card, play it free this turn");
{
  const txt = 'Shuffle your library. Then exile the top card of your library. Until end of turn, you may play that card without paying its mana cost.';
  check('compiles', comp(txt).supported && comp(txt).effects.length === 2 && comp(txt).effects[0].kind === 'shuffle');
  const t = base(); const lib0 = t.P(0).deck.remainingLibrary.length; run(t, txt);
  const ex = t.P(0).deck.exile;
  check('one card exiled from the library', ex.length === 1 && t.P(0).deck.remainingLibrary.length === lib0 - 1, `${ex.length}`);
  check('free play permission for this turn', ex[0]?.playPermission?.free === true && ex[0].playPermission.until === 'turn', JSON.stringify(ex[0]?.playPermission));
}

// ---------------------------------------------------------------- Preston, the Vanisher
section('Preston: a token copy of the creature that entered, as a 0/1 white Illusion');
{
  const txt = "Create a token that's a copy of that creature, except it's a 0/1 white Illusion.";
  check('compiles', comp(txt).supported && comp(txt).effects[0].kind === 'b151A-copy-event');
  check('"a copy of target creature" with that rider is not read as an event copy', !comp("Create a token that's a copy of target creature, except it's a 0/1 white Illusion.").effects.some(e => e.kind === 'b151A-copy-event'));
  check('a non-creature type word is not read', !comp("Create a token that's a copy of that creature, except it's a 0/1 white Banana.").supported);
  const t = base(); const e = mk(t, 0, 'battlefield', SC('Big Dragon', 'Legendary Creature — Dragon', 'Flying\nWhenever this creature attacks, draw a card.', { p: 5, t: 5, colors: ['R'], keywords: ['Flying'] }));
  run(t, txt, { eventCard: e.instanceId });
  const tk = tokens(t);
  check('one token', tk.length === 1, `${tk.length}`);
  const d = defOf(t, tk[0]);
  check('named Big Dragon, 0/1', d?.name === 'Big Dragon' && effectivePower(tk[0], d, t.game) === 0 && effectiveToughness(tk[0], d, t.game) === 1, JSON.stringify(d));
  check('white, Illusion only (no Dragon), still a creature', JSON.stringify(d.colors) === '["W"]' && /Creature/.test(d.typeLine) && /Illusion/.test(d.typeLine) && !/Dragon/.test(d.typeLine), d.typeLine);
  check('keeps flying and its ability text', /attacks, draw/.test(d.oracleText || '') && hasKeyword(tk[0], d, 'Flying'), d.oracleText);
}

{ // the whole card: the trigger fires for another nontoken creature that entered without being cast
  const PRESTON = SC('Preston, the Vanisher', 'Legendary Creature — Rabbit Wizard', "Whenever another nontoken creature you control enters, if it wasn't cast, create a token that's a copy of that creature, except it's a 0/1 white Illusion.\n{1}{W}, Sacrifice five Illusions: Exile target nonland permanent.", { p: 3, t: 3, colors: ['W'] });
  for (const cast of [false, true]) {
    const t = base(); mk(t, 0, 'battlefield', PRESTON);
    const bear = mk(t, 0, 'battlefield', SC('Grizzly', 'Creature — Bear', '', { p: 2, t: 2, colors: ['G'] }));
    if (cast) bear.wasCast = true;
    queueTriggers(t.game, { type: 'enters-battlefield', sourceId: bear.instanceId, definitionId: bear.definitionId, controllerId: t.P(0).playerId, typeLine: 'Creature — Bear' });
    const rows = (t.game.pendingTriggers || []).filter(x => x.sourceName === 'Preston, the Vanisher');
    check('the trigger is put on the stack for the entering creature', rows.length === 1);
    for (const r of rows) resolveTrigger(t.game, r, triggerBindings(t.game, r));
    const tk = tokens(t);
    check(`entered ${cast ? 'after being cast: no copy' : 'without being cast: one Illusion copy'}`, tk.length === (cast ? 0 : 1), `${tk.length}`);
    if (!cast && tk.length) { const d = defOf(t, tk[0]); check('the copy is a white 0/1 Grizzly Illusion', d.name === 'Grizzly' && /Illusion/.test(d.typeLine) && !/Bear/.test(d.typeLine) && effectivePower(tk[0], d, t.game) === 0 && effectiveToughness(tk[0], d, t.game) === 1 && JSON.stringify(d.colors) === '["W"]', JSON.stringify(d)); }
  }
}

// ---------------------------------------------------------------- Garna / Zurgo Stormrender
section('Garna: draw if the creature that died was attacking, otherwise 1 damage to each opponent');
{
  const GARNA = SC('Garna, Bloodfist of Keld', 'Legendary Creature — Human Berserker', 'Whenever another creature you control dies, draw a card if it was attacking. Otherwise, Garna deals 1 damage to each opponent.', { p: 3, t: 3, colors: ['B', 'R'] });
  check('compiles', comp('Draw a card if it was attacking. Otherwise, Garna deals 1 damage to each opponent.', 'Garna, Bloodfist of Keld').supported && comp('Draw a card if it was attacking. Otherwise, each opponent loses 1 life.').supported);
  check('"if it was attacking. Otherwise, it" is not read', !comp('Draw a card if it was attacking. Otherwise, it gains haste.').supported);
  for (const attacking of [true, false]) {
    const t = base(); mk(t, 0, 'battlefield', GARNA);
    const v = mk(t, 0, 'battlefield', SC('Grizzly', 'Creature — Bear', '', { p: 2, t: 2 }));
    if (attacking) t.game.combatState = { attackers: [{ instanceId: v.instanceId, defenderId: t.P(1).playerId }], blocks: {} };
    t.game.pendingTriggers = [];
    applyEffects(t.game, t.P(0).playerId, comp('Destroy target creature.').effects, { sourceId: null, target0: v.instanceId, onEvent: e => queueTriggers(t.game, e) });
    const rows = t.game.pendingTriggers.filter(x => x.sourceName === 'Garna, Bloodfist of Keld');
    const h0 = handN(t), l0 = t.P(1).life;
    for (const r of rows) resolveTrigger(t.game, r, triggerBindings(t.game, r));
    check(`${attacking ? 'it was attacking' : 'it was not attacking'}: one trigger`, rows.length === 1, `${rows.length}`);
    check(attacking ? 'draws a card, no damage' : 'no card, 1 damage to the opponent', attacking ? handN(t) === h0 + 1 && t.P(1).life === l0 : handN(t) === h0 && t.P(1).life === l0 - 1, `hand ${h0}->${handN(t)} life ${l0}->${t.P(1).life}`);
  }
}

// ---------------------------------------------------------------- Ignite the Future
section('Ignite the Future: free only when cast from a graveyard');
{
  const txt = 'Exile the top three cards of your library. Until the end of your next turn, you may play those cards. If this spell was cast from a graveyard, you may play cards this way without paying their mana costs.';
  check('compiles', comp(txt).supported);
  for (const fromGy of [false, true]) {
    const t = base(); const src = mk(t, 0, 'battlefield', SC('Ignite', 'Sorcery'));
    t.game.resolvingObj = { kind: 'spell' };   // the condition looks at the spell being resolved and where it was cast from
    run(t, txt, { sourceId: src.instanceId, ...(fromGy ? { selfFromZone: 'graveyard' } : { selfFromZone: 'hand' }) });
    t.game.resolvingObj = null;
    const ex = t.P(0).deck.exile.filter(c => c.playPermission);
    check(`${fromGy ? 'cast from a graveyard' : 'cast from hand'}: three cards, ${fromGy ? 'free' : 'not free'}`, ex.length === 3 && ex.every(c => !!c.playPermission.free === fromGy && c.playPermission.until === 'next-turn'), JSON.stringify(ex.map(c => c.playPermission)));
  }
  const t = base(); run(t, txt, { sourceId: null });
  const ex = t.P(0).deck.exile.filter(c => c.playPermission);
  check('no source: not free, exactly three exiled', ex.length === 3 && ex.every(c => !c.playPermission.free));
}

// ---------------------------------------------------------------- Dire Fleet Daredevil
section('Dire Fleet Daredevil: cast an opponent instant/sorcery this turn; it is exiled instead of going to a graveyard');
{
  const txt = "Exile target instant or sorcery card from an opponent's graveyard. You may cast it this turn, and mana of any type can be spent to cast that spell. If that spell would be put into a graveyard, exile it instead.";
  const r = comp(txt);
  check('compiles', r.supported && r.effects.length === 2 && r.effects[1].exileInstead === true, JSON.stringify(r.effects));
  check('without the last sentence the permit is not flagged', !comp(txt.replace(/ If that spell would.*$/, '')).effects.some(e => e.exileInstead));
  const t = base(); const c = mk(t, 1, 'graveyard', SC('Shock', 'Instant', 'Shock deals 2 damage to any target.', { mana: '{R}' }));
  run(t, txt, { grave0: c.instanceId });
  const mine = t.P(0).deck.exile.find(x => x.instanceId === c.instanceId);
  check('the card moved to my exile with a cast permission that exiles it afterwards', !!mine && mine.playPermission?.anyMana === true && mine.playPermission.castOnly === true && mine.playPermission.exileInstead === true, JSON.stringify(mine?.playPermission));
}

{ // the real cast: a zero-cost spell cast from exile under the permission goes to exile (not the graveyard) as it resolves
  const auto = d => { const open = (d.options || []).filter(o => !o.disabled); return d.kind === 'choose-many' ? open.slice(0, d.min || 0).map(o => o.id) : d.kind === 'confirm' ? true : d.kind === 'number' ? (d.min ?? 0) : open[0]?.id; };
  const settle = t => { for (let g = 0; g < 30; g++) { t.passAll(); const d = t.decision(); if (!d) break; const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: auto(d) }, { playerId: d.playerId, isHost: false }); if (!r.ok) throw new Error(`answer ${d.key}: ${r.error}`); } };
  for (const flagged of [true, false]) {
    const t = base(); t.give(0, 'Opt'); const c = t.hand(0, 'Opt');
    t.game.cardDefinitions[c.definitionId] = { ...t.game.cardDefinitions[c.definitionId], oracleText: 'You gain 2 life.', manaCost: '{R}', cmc: 1, manaValue: 1, typeLine: 'Instant' };
    c.zone = 'exile'; t.P(0).deck.hand.splice(t.P(0).deck.hand.indexOf(c), 1); t.P(0).deck.exile.push(c);
    c.playPermission = { playerId: t.P(0).playerId, until: 'turn', grantedTurn: t.game.turnNumber, castOnly: true, free: true, anyMana: true, ...(flagged ? { exileInstead: true } : {}) };
    const life0 = t.P(0).life;
    const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0)); if (!r.ok) throw new Error(r.error);
    settle(t);
    check(`${flagged ? 'with' : 'without'} the exile rider: the spell resolved`, t.P(0).life === life0 + 2, `${life0} -> ${t.P(0).life}`);
    check(`${flagged ? 'with' : 'without'} the exile rider: it ends in ${flagged ? 'exile' : 'the graveyard'}`, flagged ? t.P(0).deck.exile.some(x => x.instanceId === c.instanceId) && !gy(t).some(x => x.instanceId === c.instanceId) : gy(t).some(x => x.instanceId === c.instanceId), `gy ${gy(t).length} ex ${t.P(0).deck.exile.length}`);
  }
}

// ---------------------------------------------------------------- Rise and Shine
section('Rise and Shine: the artifact becomes a 0/0 creature with four counters (and the overloaded "each" text)');
{
  const one = 'Target noncreature artifact you control becomes a 0/0 artifact creature. Put four +1/+1 counters on each artifact that became a creature this way.';
  const each = one.replace('Target', 'Each');
  check('both compile', comp(one).supported && comp(each).supported);
  const t = base(); const a = mk(t, 0, 'battlefield', SC('Relic', 'Artifact')), b = mk(t, 0, 'battlefield', SC('Rock', 'Artifact')), bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), o = mk(t, 1, 'battlefield', SC('Their Relic', 'Artifact'));
  run(t, one, { target0: a.instanceId });
  check('target is a 4/4 artifact creature', /Creature/.test(t.game.cardDefinitions[a.definitionId].typeLine + (a.animated ? 'Creature' : '')) || effectivePower(a, defOf(t, a), t.game) === 4, JSON.stringify(a.temporaryEffects));
  check('target has four counters, the other artifact none', (a.counters?.['+1/+1'] || 0) === 4 && !(b.counters?.['+1/+1']));
  const t2 = base(); const x = mk(t2, 0, 'battlefield', SC('Relic', 'Artifact')), y = mk(t2, 0, 'battlefield', SC('Rock', 'Artifact')), z = mk(t2, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), w = mk(t2, 1, 'battlefield', SC('Their Relic', 'Artifact'));
  run(t2, each);
  check('overload: both of my noncreature artifacts get four counters', x.counters?.['+1/+1'] === 4 && y.counters?.['+1/+1'] === 4, JSON.stringify([x.counters, y.counters]));
  check('overload: the creature and the opponent\'s artifact are untouched', !z.counters?.['+1/+1'] && !w.counters?.['+1/+1']);
}

done();
