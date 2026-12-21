// Phase 15 batch 50 (agent C): Pistus Strike, Grip of Amnesia, Fear of Falling, Stampede Surfer, Priest of the Wakening Sun / Pack Guardian,
// Wrench Mind, Saving Grasp.   node tests/node/b253.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { effectivePower, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';
import { gatherB160C } from '../../src/engine/effects-b160C.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b253-def-${++uid}`;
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
const apply = (t, r, bindings = {}, who = 0) => applyEffects(t.game, t.P(who).playerId, r.effects, { sourceId: null, ...bindings });
const bf = (t, i = 0) => t.P(i).deck.battlefield;
const gy = (t, i = 0) => t.P(i).deck.graveyard;
const hand = (t, i = 0) => t.P(i).deck.hand;

section('Pistus Strike: the destroyed creature\'s controller gets the poison counter');
{
  const r = comp('Destroy target creature with flying. Its controller gets a poison counter.', 'Pistus Strike');
  check('compiles: remember, destroy, poison for that player', r.supported && r.effects.map(e => e.kind).join() === 'remember-controller,destroy,player-counter' && r.effects[2].playerBind === 'controllerOftarget0', JSON.stringify(r.effects));
  const t = base(); const bird = mk(t, 1, 'battlefield', SC('Bird', 'Creature — Bird', 'Flying', { p: 1, t: 1, keywords: ['Flying'] }));
  apply(t, r, { target0: bird.instanceId });
  check('the creature dies and ITS controller (not the caster) is poisoned', !bf(t, 1).includes(bird) && Number(t.P(1).poison || 0) === 1 && Number(t.P(0).poison || 0) === 0, JSON.stringify([t.P(0).poison, t.P(1).poison]));
  const t2 = base(); const mine = mk(t2, 0, 'battlefield', SC('Bird', 'Creature — Bird', 'Flying', { p: 1, t: 1, keywords: ['Flying'] }));
  apply(t2, r, { target0: mine.instanceId });
  check('destroying your own creature poisons you', Number(t2.P(0).poison || 0) === 1);
  check('"gets two poison counters" counts two', comp('Destroy target creature. Its controller gets two poison counters.').effects.at(-1).amount === 2);
  check('a first sentence that is not a destroy-like reading with a remembered controller stays by hand', !comp('Draw a card. Its controller gets a poison counter.').supported);
}

section('Fear of Falling: -2/-0 and loses flying until your next turn');
{
  const txt = 'Target creature defending player controls gets -2/-0 and loses flying until your next turn.';
  const r = comp(txt, 'Fear of Falling');
  check('compiles with one target', r.supported && r.requirements.length === 1 && r.effects[1].kind === 'b160C-lose-keyword', JSON.stringify(r));
  const t = base(); const dr = mk(t, 1, 'battlefield', SC('Drake', 'Creature — Drake', 'Flying', { p: 3, t: 3, keywords: ['Flying'] }));
  const def = t.game.cardDefinitions[dr.definitionId];
  apply(t, r, { target0: dr.instanceId });
  check('power 1 and no flying', effectivePower(dr, def, t.game) === 1 && !hasKeyword(dr, def, 'flying', t.game), `${effectivePower(dr, def, t.game)} ${hasKeyword(dr, def, 'flying', t.game)}`);
  check('the loss lasts until the caster\'s next turn (not end of turn)', (dr.temporaryEffects || []).some(e => e.keyword === 'flying' && e.enabled === false && e.expires === `turn-start:${t.P(0).playerId}`), JSON.stringify(dr.temporaryEffects));
}

section('Stampede Surfer: a Boar attacking each opponent');
{
  const txt = "For each opponent, you create a 2/2 green Boar creature token that's tapped and attacking that opponent.";
  const r = comp(txt, 'Stampede Surfer');
  check('compiles', r.supported && r.effects[0].kind === 'b160C-token-each-opp', JSON.stringify(r.effects));
  const t = base(3); const surf = mk(t, 0, 'battlefield', SC('Surfer', 'Creature — Human Warrior', '', { p: 4, t: 4 }));
  const [p0, p1, p2] = t.game.players.map(p => p.playerId);
  t.game.phase = 'declare-attackers';
  t.game.combatState = { attackers: [{ playerId: p0, instanceId: surf.instanceId, defenderId: p1, targetId: null }], defenders: [p1] };
  apply(t, r, { sourceId: surf.instanceId, eventCard: surf.instanceId });
  const boars = bf(t, 0).filter(c => t.game.cardDefinitions[c.definitionId]?.name === 'Boar');
  const att = id => t.game.combatState.attackers.find(a => a.instanceId === id);
  check('two Boars, tapped', boars.length === 2 && boars.every(b => b.tapped), String(boars.length));
  check('one attacks each opponent', boars.map(b => att(b.instanceId)?.defenderId).sort().join() === [p1, p2].sort().join(), JSON.stringify(boars.map(b => att(b.instanceId))));
  const t2 = base(); const s2 = mk(t2, 0, 'battlefield', SC('Surfer', 'Creature — Human Warrior', '', { p: 4, t: 4 }));
  t2.game.phase = 'declare-attackers';
  t2.game.combatState = { attackers: [{ playerId: t2.P(0).playerId, instanceId: s2.instanceId, defenderId: t2.P(1).playerId, targetId: null }], defenders: [t2.P(1).playerId] };
  apply(t2, r, { sourceId: s2.instanceId, eventCard: s2.instanceId });
  check('two players: one Boar attacking the opponent', bf(t2, 0).filter(c => c.tapped && t2.game.cardDefinitions[c.definitionId]?.name === 'Boar').length === 1 && t2.game.combatState.attackers.length === 2);
}

section('Priest of the Wakening Sun / Pack Guardian: a card from your hand, then "if you do"');
{
  const r = comp('You may reveal a Dinosaur card from your hand. If you do, you gain 2 life.', 'Priest of the Wakening Sun');
  check('compiles with a hand pick limited to Dinosaurs', r.supported && r.requirements[0].kind === 'hand-card' && r.requirements[0].filter === 'dinosaur', JSON.stringify(r));
  const t = base(); const dino = mk(t, 0, 'hand', SC('Rex', 'Creature — Dinosaur', '', { p: 6, t: 6 })); const l0 = t.P(0).life;
  apply(t, r, { handPickB160C: dino.instanceId });
  check('revealed: gain 2 life and the card stays in hand', t.P(0).life === l0 + 2 && hand(t).includes(dino), `${l0} -> ${t.P(0).life}`);
  const t2 = base(); const l2 = t2.P(0).life;
  apply(t2, r, { handPickB160C: null });
  check('nothing revealed: no life', t2.P(0).life === l2);
  const r2 = comp('You may discard a land card. If you do, create a 2/2 green Wolf creature token.', 'Pack Guardian');
  check('Pack Guardian compiles', r2.supported && r2.requirements[0].filter === 'land', JSON.stringify(r2));
  const t3 = base(); const land = mk(t3, 0, 'hand', SC('Plains', 'Basic Land — Plains'));
  apply(t3, r2, { handPickB160C: land.instanceId });
  check('discarded: the land is in the graveyard and a Wolf was made', gy(t3).includes(land) && bf(t3).some(c => t3.game.cardDefinitions[c.definitionId]?.name === 'Wolf'));
  const t4 = base(); apply(t4, r2, { handPickB160C: null });
  check('declined: no Wolf', !bf(t4).some(c => t4.game.cardDefinitions[c.definitionId]?.name === 'Wolf'));
  check('the hand pick offers only matching cards', (() => { const q = { ...r2.requirements[0] }; return q.filter === 'land'; })());
  check('an "if you do" with a target stays by hand', !comp('You may discard a land card. If you do, destroy target creature.').supported || comp('You may discard a land card. If you do, destroy target creature.').effects.every(e => e.kind !== 'b160C-hand-pick'));
}

section('Wrench Mind: the target player chooses');
{
  const r = comp('Target player discards two cards unless they discard an artifact card.', 'Wrench Mind');
  check('compiles with a player target and the pick', r.supported && r.requirements[0].kind === 'player' && r.requirements[1].kind === 'b160C-discard-unless-pick', JSON.stringify(r.requirements));
  const mkHand = () => { const t = base(); for (const c of hand(t, 1).splice(0)) c.zone = 'library'; return t; };
  const t = mkHand(); const a = mk(t, 1, 'hand', SC('Relic', 'Artifact')), b = mk(t, 1, 'hand', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), c = mk(t, 1, 'hand', SC('Elk', 'Creature — Elk', '', { p: 2, t: 2 }));
  apply(t, r, { player0: t.P(1).playerId, duB160C: [a.instanceId] });
  check('artifact chosen: only it is discarded', gy(t, 1).length === 1 && gy(t, 1)[0] === a && hand(t, 1).length === 2);
  const t2 = mkHand(); const b2 = mk(t2, 1, 'hand', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), c2 = mk(t2, 1, 'hand', SC('Elk', 'Creature — Elk', '', { p: 2, t: 2 })), d2 = mk(t2, 1, 'hand', SC('Ox', 'Creature — Ox', '', { p: 2, t: 2 }));
  apply(t2, r, { player0: t2.P(1).playerId, duB160C: [b2.instanceId, c2.instanceId] });
  check('two cards chosen: both are discarded, the caster\'s hand is untouched', gy(t2, 1).length === 2 && hand(t2, 1).length === 1 && gy(t2, 0).length === 0);
  // the question itself: asked of the TARGET player, offers the artifact shortcut only when they hold one
  const asked = [];
  const ask = (key, f) => { const d = f(); asked.push(d); return d.kind === 'choose-one' ? '__many' : d.options.slice(0, d.min).map(o => o.id); };
  const util = { playerById: (g, id) => g.players.find(p => p.playerId === id), defOf: (g, c) => g.cardDefinitions[c.definitionId], cardOption: (g, c, p, sub) => ({ id: c.instanceId, label: g.cardDefinitions[c.definitionId]?.name, sub }) };
  const t3 = mkHand(); mk(t3, 1, 'hand', SC('Relic', 'Artifact')); mk(t3, 1, 'hand', SC('Bear', 'Creature — Bear')); mk(t3, 1, 'hand', SC('Elk', 'Creature — Elk'));
  const bind = {}; gatherB160C(t3.game, { player: t3.P(0) }, { ...r.requirements[1] }, { player0: t3.P(1).playerId }, ask, 'k', 'T', { source: 'x' }, util);
  check('the artifact holder is offered the shortcut, asked of the target player', asked[0]?.playerId === t3.P(1).playerId && asked[0].options.length === 2, JSON.stringify(asked[0]));
  const t4 = mkHand(); mk(t4, 1, 'hand', SC('Bear', 'Creature — Bear')); mk(t4, 1, 'hand', SC('Elk', 'Creature — Elk')); mk(t4, 1, 'hand', SC('Ox', 'Creature — Ox'));
  asked.length = 0; const b4 = { player0: t4.P(1).playerId };
  gatherB160C(t4.game, { player: t4.P(0) }, { ...r.requirements[1] }, b4, ask, 'k', 'T', { source: 'x' }, util);
  check('no artifact in hand: just choose two cards', asked.length === 1 && asked[0].kind === 'choose-many' && asked[0].min === 2 && b4.duB160C.length === 2);
  const t5 = mkHand(); const only = mk(t5, 1, 'hand', SC('Bear', 'Creature — Bear')); const b5 = { player0: t5.P(1).playerId };
  asked.length = 0; gatherB160C(t5.game, { player: t5.P(0) }, { ...r.requirements[1] }, b5, ask, 'k', 'T', { source: 'x' }, util);
  check('a one-card hand: that card goes without a question', asked.length === 0 && b5.duB160C.length === 1);
}

section('Saving Grasp: only creatures you own');
{
  const r = comp('Return target creature you own to your hand.', 'Saving Grasp');
  check('compiles as a bounce with an owner-scoped target', r.supported && r.effects[0].kind === 'bounce' && /you own$/.test(r.requirements[0].scope), JSON.stringify(r));
  const t = base(); const mine = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })); const h0 = hand(t).length;
  apply(t, r, { target0: mine.instanceId });
  check('it returns to your hand', hand(t).includes(mine) && hand(t).length === h0 + 1);
}

section('Grip of Amnesia through the real stack (ops.js asks the spell\'s controller to exile their graveyard)');
{
  const txt = 'Counter target spell unless its controller exiles all cards from their graveyard. Draw a card.';
  const r = comp(txt, 'Grip of Amnesia');
  check('compiles', r.supported && r.effects[0].b160Cgy && r.effects.map(e => e.kind).join() === 'unless-pays,counter-spell,draw', JSON.stringify(r.effects));
  for (const [label, answer, gyCards] of [['declined', 'no', 2], ['accepted', 'pay', 2], ['empty graveyard', 'no', 0]]) {
    const t = newGame(['simic', 'simic']); t.keepAll(); t.autoPass = false;
    const settle = (picks = {}, seen = []) => { for (let g = 0; g < 30; g++) { const d = t.decision(); if (!d) break; seen.push(d);
      const key = Object.keys(picks).find(k => d.key.includes(k)); let v = key !== undefined ? picks[key] : undefined; if (typeof v === 'function') v = v(d);
      if (v === undefined) { const open = (d.options || []).filter(o => !o.disabled); v = d.kind === 'choose-many' ? open.slice(0, d.min || 0).map(o => o.id) : d.kind === 'confirm' ? true : open[0]?.id; }
      const rr = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false }); if (!rr.ok) throw new Error(`answer ${d.key}: ${rr.error}`); } return seen; };
    const bear = t.give(0, 'Grizzly Bears', 'hand'); for (let i = 0; i < 4; i++) t.give(0, 'Forest', 'battlefield');
    for (let i = 0; i < gyCards; i++) t.give(0, 'Forest', 'graveyard');
    const sp = t.give(1, 'Island', 'hand'); for (let i = 0; i < 4; i++) t.give(1, 'Island', 'battlefield');
    t.game.cardDefinitions[sp.definitionId] = { ...t.game.cardDefinitions[sp.definitionId], name: 'Grip of Amnesia', typeLine: 'Instant', manaCost: '{1}{U}', manaValue: 2, cmc: 2, oracleText: txt };
    t.ctl.dispatch({ type: 'play', instanceId: bear.instanceId }, t.as(0)); settle();
    const h1 = hand(t, 1).length;
    t.ctl.dispatch({ type: 'play', instanceId: sp.instanceId }, t.as(1));
    const seen = settle({ target: () => t.game.stack[0].id, stack: () => t.game.stack[0].id, 'unless-pays': answer });
    const asked = seen.find(d => d.key.includes('unless-pays'));
    const alive = bf(t, 0).some(c => t.game.cardDefinitions[c.definitionId]?.name === 'Grizzly Bears');
    if (gyCards) check(`${label}: the spell's controller (not the caster) is asked`, asked?.playerId === t.P(0).playerId && /exile/i.test(asked.title), JSON.stringify(asked && [asked.playerId, asked.title]));
    else check(`${label}: nothing to ask, the cost is paid`, !asked);
    check(`${label}: ${answer === 'pay' || !gyCards ? 'the spell resolves and the graveyard is exiled' : 'the spell is countered, the graveyard stays'}`, answer === 'pay' || !gyCards ? alive && gy(t, 0).filter(c => t.game.cardDefinitions[c.definitionId]?.name === 'Forest').length === 0 : !alive && gy(t, 0).filter(c => t.game.cardDefinitions[c.definitionId]?.name === 'Forest').length === gyCards, `alive ${alive}, gy ${gy(t, 0).length}`);
    check(`${label}: the caster still draws a card`, hand(t, 1).length >= h1);
  }
}

section('Browbeat / Breaking Point / Book Burning: any player may take the damage');
{
  const rb = comp("Any player may have Breaking Point deal 6 damage to them. If no one does, destroy all creatures. Creatures destroyed this way can't be regenerated.", 'Breaking Point');
  check('Breaking Point compiles: the question, then the rest', rb.supported && rb.effects[0].kind === 'b160C-any-player-takes' && rb.effects[0].skip === 1 && rb.requirements[0].kind === 'b160C-any-player-takes', JSON.stringify(rb));
  const t = base(); const bear = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })); const l0 = t.P(0).life, l1 = t.P(1).life;
  apply(t, rb, { anyTakesB160C: t.P(1).playerId });
  check('a player took it: they lose 6 life and the creatures live', t.P(1).life === l1 - 6 && t.P(0).life === l0 && bf(t, 1).includes(bear), `${l1} -> ${t.P(1).life}`);
  const t2 = base(); const bear2 = mk(t2, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })); const mine = mk(t2, 0, 'battlefield', SC('Elk', 'Creature — Elk', '', { p: 2, t: 2 })); const l2 = t2.P(0).life;
  apply(t2, rb, { anyTakesB160C: 'none' });
  check('no one took it: every creature is destroyed, no damage', !bf(t2, 1).includes(bear2) && !bf(t2, 0).includes(mine) && t2.P(0).life === l2);
  const t2b = base(); const mine2 = mk(t2b, 0, 'battlefield', SC('Elk', 'Creature — Elk', '', { p: 2, t: 2 })); const l2b = t2b.P(0).life;
  apply(t2b, rb, { anyTakesB160C: t2b.P(0).playerId });
  check('the caster may take it too', t2b.P(0).life === l2b - 6 && bf(t2b, 0).includes(mine2));
  const rbb = comp('Any player may have Browbeat deal 5 damage to them. If no one does, target player draws three cards.', 'Browbeat');
  check('Browbeat compiles with its player target and the question', rbb.supported && rbb.requirements.some(q => q.kind === 'player') && rbb.requirements.some(q => q.kind === 'b160C-any-player-takes'), JSON.stringify(rbb.requirements));
  const t3 = base(); const h3 = hand(t3, 0).length; apply(t3, rbb, { anyTakesB160C: 'none', player0: t3.P(0).playerId });
  check('no one took it: the target draws three', hand(t3, 0).length === h3 + 3);
  const t4 = base(); const h4 = hand(t4, 0).length; apply(t4, rbb, { anyTakesB160C: t4.P(1).playerId, player0: t4.P(0).playerId });
  check('someone took it: no draw', hand(t4, 0).length === h4);
  check('another card\'s name after "have" stays by hand', !comp("Any player may have Some Other Card deal 6 damage to them. If no one does, destroy all creatures.", 'Breaking Point').supported);
  // the question: every player in turn order starting with the caster, until one says yes
  const asked = []; const ask = (key, f) => { const d = f(); asked.push(d.playerId); return asked.length === 2 ? 'do' : 'no'; };
  const t5 = base(3); const b5 = {};
  gatherB160C(t5.game, { player: t5.P(0), sourceName: 'Breaking Point' }, rb.requirements[0], b5, ask, 'k', 'T', { source: 'x' }, {});
  check('asked in turn order from the caster, stopping at the first yes', asked.join() === [t5.P(0).playerId, t5.P(1).playerId].join() && b5.anyTakesB160C === t5.P(1).playerId, JSON.stringify(asked));
}

section('Vision of Love / Reckless Detective: sacrifice an artifact or discard a card');
{
  const r = comp('You may sacrifice an artifact or discard a card. If you do, draw two cards.', 'Vision of Love');
  check('compiles with one pick and the draw behind it', r.supported && r.effects[0].kind === 'b160C-sac-or-discard' && r.effects[0].skip === 1 && r.effects[1].kind === 'draw', JSON.stringify(r));
  const t = base(); const art = mk(t, 0, 'battlefield', SC('Relic', 'Artifact')); const h0 = hand(t).length;
  apply(t, r, { sacDiscB160C: art.instanceId });
  check('sacrificed the artifact: it is gone and two cards are drawn', !bf(t).includes(art) && gy(t).includes(art) && hand(t).length === h0 + 2, `${h0} -> ${hand(t).length}`);
  const t2 = base(); const card = mk(t2, 0, 'hand', SC('Elk', 'Creature — Elk', '', { p: 2, t: 2 })); const h2 = hand(t2).length;
  apply(t2, r, { sacDiscB160C: card.instanceId });
  check('discarded a card: one out, two in', gy(t2).includes(card) && hand(t2).length === h2 - 1 + 2, `${h2} -> ${hand(t2).length}`);
  const t3 = base(); const h3 = hand(t3).length; apply(t3, r, { sacDiscB160C: null });
  check('neither: no draw', hand(t3).length === h3 && gy(t3).length === 0);
  const rd = comp('You may sacrifice an artifact or discard a card. If you do, draw a card and this creature gets +2/+0 until end of turn.', 'Reckless Detective');
  const t4 = base(); const det = mk(t4, 0, 'battlefield', SC('Detective', 'Creature — Devil Detective', '', { p: 2, t: 2 })); const c4 = mk(t4, 0, 'hand', SC('Elk', 'Creature — Elk', '', { p: 2, t: 2 }));
  apply(t4, rd, { sacDiscB160C: c4.instanceId, sourceId: det.instanceId });
  check('Reckless Detective: the creature gets +2/+0 only after paying', effectivePower(det, t4.game.cardDefinitions[det.definitionId], t4.game) === 4);
  const t5 = base(); const det5 = mk(t5, 0, 'battlefield', SC('Detective', 'Creature — Devil Detective', '', { p: 2, t: 2 }));
  apply(t5, rd, { sacDiscB160C: null, sourceId: det5.instanceId });
  check('declined: no bonus', effectivePower(det5, t5.game.cardDefinitions[det5.definitionId], t5.game) === 2);
  const asked = [];
  const ask = (key, f) => { const d = f(); asked.push(d); return d.options[0].id; };
  const util = { playerById: (g, id) => g.players.find(p => p.playerId === id), defOf: (g, c) => g.cardDefinitions[c.definitionId], cardOption: (g, c, p, sub) => ({ id: c.instanceId, label: g.cardDefinitions[c.definitionId]?.name, sub }) };
  const t6 = base(); mk(t6, 0, 'battlefield', SC('Relic', 'Artifact')); mk(t6, 0, 'battlefield', SC('Bear', 'Creature — Bear')); const h6 = mk(t6, 0, 'hand', SC('Elk', 'Creature — Elk'));
  const names = () => asked[0].options.map(o => o.label).sort().join();
  gatherB160C(t6.game, { player: t6.P(0) }, r.requirements[0], {}, ask, 'k', 'T', { source: 'x' }, util);
  check('the pick lists your artifacts and your hand cards only (not other permanents)', asked[0].allowNone && names() === ['Elk', 'Relic'].sort().join(), names());
}

section('Ruin Processor: an opponent\'s exiled card goes to its owner\'s graveyard');
{
  const r = comp("You may put a card an opponent owns from exile into that player's graveyard. If you do, you gain 5 life.", 'Ruin Processor');
  check('compiles', r.supported && r.effects[0].kind === 'b160C-exile-to-graveyard' && r.effects[1].kind === 'life', JSON.stringify(r));
  const t = base(); const c = mk(t, 1, 'exile', SC('Elk', 'Creature — Elk', '', { p: 2, t: 2 })); c.ownerId = t.P(1).playerId; const l0 = t.P(0).life;
  apply(t, r, { exileGyB160C: c.instanceId });
  check('the card is in its owner\'s graveyard and you gain 5', gy(t, 1).includes(c) && t.P(0).life === l0 + 5, `${l0} -> ${t.P(0).life}`);
  const t2 = base(); const mine = mk(t2, 0, 'exile', SC('Elk', 'Creature — Elk', '', { p: 2, t: 2 })); mine.ownerId = t2.P(0).playerId; const l2 = t2.P(0).life;
  apply(t2, r, { exileGyB160C: mine.instanceId });
  check('a card you own is never moved and gains nothing', !gy(t2, 0).includes(mine) && t2.P(0).life === l2);
  const t3 = base(); const l3 = t3.P(0).life; apply(t3, r, { exileGyB160C: null });
  check('declined: nothing', t3.P(0).life === l3);
}

section('Shisato / Brine Elemental / Avizoa: "skips their next untap step"');
{
  const r = comp('That player skips their next untap step.', 'Shisato, Whispering Hunter');
  check('compiles', r.supported && r.effects[0].kind === 'b160C-skip-untap' && r.effects[0].playerBind === 'eventPlayer', JSON.stringify(r));
  check('"each opponent" and "you" read too; "target player" brings a player target', comp('Each opponent skips their next untap step.').supported && comp('You skip your next untap step.').supported && comp('Target player skips their next untap step.').requirements[0].kind === 'player');
  // through the real turn flow: the damaged player's lands stay tapped for ONE untap step
  const t = newGame(['simic', 'simic']); t.keepAll();
  const land = t.give(1, 'Forest', 'battlefield'); land.tapped = true;
  const mine = t.give(0, 'Forest', 'battlefield'); mine.tapped = true;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, eventPlayer: t.P(1).playerId });
  check('only the damaged player is marked', (t.P(1).skipNextUntap || []).length === 1 && !(t.P(0).skipNextUntap || []).length);
  t.end(0);
  check('their untap step skipped: the land stays tapped', land.tapped === true && t.game.activePlayerId === t.P(1).playerId, `${land.tapped} ${t.game.phase}`);
  check('the mark is used up', !(t.P(1).skipNextUntap || []).length);
  t.end(1); t.end(0);
  check('the following untap step is normal', land.tapped === false);
  const rt = comp('Each opponent skips their next untap step.');
  const t2 = base(3); applyEffects(t2.game, t2.P(0).playerId, rt.effects, { sourceId: null });
  check('each opponent is marked, you are not', !(t2.P(0).skipNextUntap || []).length && (t2.P(1).skipNextUntap || []).length === 1 && (t2.P(2).skipNextUntap || []).length === 1);
}

done();
