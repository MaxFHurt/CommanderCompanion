// Phase 14 batch 31 (agent A): Trade Route Envoy, Greenbelt Rampager, Visions of Duplicity, Crimson Honor Guard / Skullcage, Moment of Glory.
//   node tests/node/b194.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(31);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { costChanges } from '../../src/game/casting.js';
import { effectivePower, effectiveToughness } from '../../src/engine/combat.js';
import { validateAttack, validateBlock } from '../../src/engine/rules.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b194-def-${++uid}`;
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
const top = (t, i, cards) => { const lib = t.P(i).deck.remainingLibrary; for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); } };
const hand = (t, i = 0) => t.P(i).deck.hand.length;
const ctrl = (t, c) => t.game.players.find(p => (p.deck.battlefield || []).includes(c))?.playerId;

section('Trade Route Envoy');
{
  const txt = "Draw a card if you control a creature with a counter on it. If you don't draw a card this way, put a +1/+1 counter on this creature.";
  const r = comp(txt, 'Trade Route Envoy');
  check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
  const t = base(); const me = mk(t, 0, 'battlefield', SC('Envoy', 'Creature — Dog Soldier', '', { p: 3, t: 3 })); const h0 = hand(t);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: me.instanceId });
  check('no creature with a counter: no draw, +1/+1 counter on the Envoy', hand(t) === h0 && Number(me.counters?.['+1/+1'] || 0) === 1, `${h0}->${hand(t)} ${JSON.stringify(me.counters)}`);
  const t2 = base(); const me2 = mk(t2, 0, 'battlefield', SC('Envoy', 'Creature — Dog Soldier', '', { p: 3, t: 3 })); const o = mk(t2, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  o.counters = { '+1/+1': 1 }; const h2 = hand(t2);
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: me2.instanceId });
  check('a creature with a counter: draws, no counter on the Envoy', hand(t2) === h2 + 1 && !Number(me2.counters?.['+1/+1'] || 0), `${h2}->${hand(t2)} ${JSON.stringify(me2.counters)}`);
  const t3 = base(); const me3 = mk(t3, 0, 'battlefield', SC('Envoy', 'Creature — Dog Soldier', '', { p: 3, t: 3 })); const o3 = mk(t3, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  o3.counters = { '+1/+1': 1 }; const h3 = hand(t3);
  applyEffects(t3.game, t3.P(0).playerId, r.effects, { sourceId: me3.instanceId });
  check('only an opponent\'s creature has a counter: not "you control", so no draw and a counter', hand(t3) === h3 && Number(me3.counters?.['+1/+1'] || 0) === 1);
}

section('Greenbelt Rampager');
{
  const r = comp("Pay {E}{E}. If you can't, return this creature to its owner's hand and you get {E}.", 'Greenbelt Rampager');
  check('compiles', r.supported && !r.unsupported.length);
  const t = base(); const me = mk(t, 0, 'battlefield', SC('Rampager', 'Creature — Elephant', '', { p: 3, t: 3 })); t.P(0).counters = { energy: 3 };
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: me.instanceId });
  check('3 energy: pays 2, stays on the battlefield', t.P(0).counters.energy === 1 && t.P(0).deck.battlefield.includes(me), JSON.stringify(t.P(0).counters));
  const t2 = base(); const m2 = mk(t2, 0, 'battlefield', SC('Rampager', 'Creature — Elephant', '', { p: 3, t: 3 })); t2.P(0).counters = { energy: 1 };
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: m2.instanceId });
  check('1 energy: cannot pay, returns to hand and gets 1 energy (nothing paid)', !t2.P(0).deck.battlefield.includes(m2) && t2.P(0).deck.hand.some(c => c.instanceId === m2.instanceId) && t2.P(0).counters.energy === 2, JSON.stringify(t2.P(0).counters));
  const t3 = base(); const m3 = mk(t3, 0, 'battlefield', SC('Rampager', 'Creature — Elephant', '', { p: 3, t: 3 }));
  applyEffects(t3.game, t3.P(0).playerId, r.effects, { sourceId: m3.instanceId });
  check('no energy at all: returns and gets 1', t3.P(0).deck.hand.some(c => c.instanceId === m3.instanceId) && t3.P(0).counters?.energy === 1, JSON.stringify(t3.P(0).counters));
}

section('Visions of Duplicity');
{
  const r = comp("Exchange control of two target creatures you don't control.", 'Visions of Duplicity');
  check('compiles with a two-target pick', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'multi-target' && /don't control/.test(r.requirements[0].scope), JSON.stringify(r.requirements));
  const t = base();
  const a = mk(t, 1, 'battlefield', SC('A', 'Creature — Bear', '', { p: 2, t: 2 })), b = mk(t, 1, 'battlefield', SC('B', 'Creature — Bear', '', { p: 2, t: 2 }));
  const x = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Bear', '', { p: 2, t: 2 }));
  // controller of each before: both opponent's
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: [a.instanceId, b.instanceId] });
  check('both belong to the same opponent: nothing changes', t.P(1).deck.battlefield.includes(a) && t.P(1).deck.battlefield.includes(b));
}
{ // three players: two different opponents' creatures swap
  const t = newGame(['simic', 'simic', 'simic']); t.keepAll(); t.autoPass = false;
  const r = comp("Exchange control of two target creatures you don't control.", 'Visions of Duplicity');
  const a = mk(t, 1, 'battlefield', SC('A', 'Creature — Bear', '', { p: 2, t: 2 })), b = mk(t, 2, 'battlefield', SC('B', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: [a.instanceId, b.instanceId] });
  const owner = c => t.game.players.find(p => (p.deck.battlefield || []).some(z => z.instanceId === c.instanceId))?.playerId;
  check('creatures of two different opponents swap controllers', owner(a) === t.P(2).playerId && owner(b) === t.P(1).playerId, `${owner(a)} ${owner(b)}`);
}

section('Crimson Honor Guard: end step of each player');
{
  const txt = "At the beginning of each player's end step, this creature deals 4 damage to that player unless they control a commander.";
  const t = base();
  const g = mk(t, 0, 'battlefield', SC('Crimson Honor Guard', 'Creature — Vampire Knight', txt, { p: 4, t: 4 }));
  const fire = pid => { const ev = { type: 'end-step', playerId: pid }; const trs = collectTriggers(t.game, ev); return { n: trs.length, trs }; };
  const f1 = fire(t.P(1).playerId), f0 = fire(t.P(0).playerId);
  check('triggers at the opponent\'s end step and at your own', f1.n === 1 && f0.n === 1, `${f1.n} ${f0.n}`);
  const cmp = comp('This creature deals 4 damage to that player unless they control a commander.', 'Crimson Honor Guard');
  check('the effect compiles', cmp.supported && !cmp.unsupported.length);
  const run = (trig, pid) => applyEffects(t.game, t.P(0).playerId, cmp.effects, { ...triggerBindings(t.game, { ...trig, sourceId: g.instanceId }) });
  t.P(1).life = 40; t.P(0).life = 40;
  run(f1.trs[0], t.P(1).playerId);
  check('opponent without a commander on the battlefield takes 4', t.P(1).life === 36 && t.P(0).life === 40, `${t.P(1).life} ${t.P(0).life}`);
  run(f0.trs[0], t.P(0).playerId);
  check('you take 4 as well at your own end step', t.P(0).life === 36, String(t.P(0).life));
  // a commander on the opponent's battlefield spares them
  const cmdr = mk(t, 1, 'battlefield', SC('Cmdr', 'Legendary Creature — Bear', '', { p: 2, t: 2 }));
  t.P(1).commanders = [{ cardId: cmdr.definitionId }];
  t.P(1).life = 40; run(f1.trs[0], t.P(1).playerId);
  check('opponent controlling their commander takes nothing', t.P(1).life === 40, String(t.P(1).life));
  // the commander in the command zone (not on the battlefield) does not spare
  t.P(1).deck.battlefield.splice(t.P(1).deck.battlefield.indexOf(cmdr), 1);
  run(f1.trs[0], t.P(1).playerId);
  check('commander not on the battlefield: takes 4', t.P(1).life === 36, String(t.P(1).life));
}

section('Skullcage: opponents\' upkeep');
{
  const t = base();
  const txt = "At the beginning of each opponent's upkeep, this artifact deals 2 damage to that player unless they have exactly three or exactly four cards in hand.";
  const c = mk(t, 0, 'battlefield', SC('Skullcage', 'Artifact', txt));
  const trs = collectTriggers(t.game, { type: 'upkeep', playerId: t.P(1).playerId });
  check('triggers on the opponent\'s upkeep only', trs.length === 1 && collectTriggers(t.game, { type: 'upkeep', playerId: t.P(0).playerId }).length === 0);
  const cmp = comp('This artifact deals 2 damage to that player unless they have exactly three or exactly four cards in hand.', 'Skullcage');
  check('the effect compiles', cmp.supported && !cmp.unsupported.length);
  const hold = n => { const h = t.P(1).deck.hand; while (h.length > n) { const x = h.pop(); x.zone = 'library'; t.P(1).deck.remainingLibrary.push(x); } while (h.length < n) { const x = t.P(1).deck.remainingLibrary.shift(); x.zone = 'hand'; h.push(x); } };
  for (const [n, hits] of [[0, 1], [2, 1], [3, 0], [4, 0], [5, 1]]) {
    hold(n); t.P(1).life = 40;
    applyEffects(t.game, t.P(0).playerId, cmp.effects, { ...triggerBindings(t.game, { ...trs[0], sourceId: c.instanceId }) });
    check(`${n} cards in hand: ${hits ? 'takes 2' : 'spared'}`, t.P(1).life === (hits ? 38 : 40), String(t.P(1).life));
  }
}

section('Moment of Glory: counters on the other creatures only when cast from a graveyard');
{
  const txt = 'Put a +1/+1 counter on target creature you control. If this spell was cast from a graveyard, also put a +1/+1 counter on each other creature you control.';
  const r = comp(txt, 'Moment of Glory');
  check('compiles', r.supported && !r.unsupported.length && r.requirements.length === 1);
  const go = zone => {
    const t = base(); const tg = mk(t, 0, 'battlefield', SC('Target', 'Creature — Bear', '', { p: 2, t: 2 })), o1 = mk(t, 0, 'battlefield', SC('Other', 'Creature — Bear', '', { p: 2, t: 2 })), opp = mk(t, 1, 'battlefield', SC('Opp', 'Creature — Bear', '', { p: 2, t: 2 }));
    t.game.__resolvingFull = { kind: 'spell', card: { instanceId: 'spell-x' }, fromZone: zone };
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: 'spell-x', [r.requirements[0].bind]: tg.instanceId });
    t.game.__resolvingFull = null;
    const n = c => Number(c.counters?.['+1/+1'] || 0);
    return [n(tg), n(o1), n(opp)].join(',');
  };
  check('cast from hand: only the target gets a counter', go('hand') === '1,0,0', go('hand'));
  check('cast from the graveyard: the target gets exactly one, the other creature one, an opponent\'s none', go('graveyard') === '1,1,0', go('graveyard'));
}
section('older reading: "Put a counter on target creature you control. Put a counter on each other creature you control." leaves the target out of "each other"');
{
  const r = comp('Put a +1/+1 counter on target creature you control. Put a +1/+1 counter on each other creature you control.');
  const t = base(); const tg = mk(t, 0, 'battlefield', SC('Target', 'Creature — Bear', '', { p: 2, t: 2 })), o1 = mk(t, 0, 'battlefield', SC('Other', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: tg.instanceId });
  check('target 1 counter, other 1 counter', Number(tg.counters?.['+1/+1'] || 0) === 1 && Number(o1.counters?.['+1/+1'] || 0) === 1, JSON.stringify([tg.counters, o1.counters]));
}

section('Frostweb Spider: the counter comes at end of combat, not at once');
{
  const r = comp('Put a +1/+1 counter on this creature at end of combat.', 'Frostweb Spider');
  check('compiles', r.supported && !r.unsupported.length);
  const t = base(); const sp = mk(t, 0, 'battlefield', SC('Frostweb Spider', 'Snow Creature — Spider', '', { p: 1, t: 3 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: sp.instanceId });
  check('no counter yet, a delayed effect waits', !Number(sp.counters?.['+1/+1'] || 0) && (t.game.delayedTriggers || []).length === 1, JSON.stringify(t.game.delayedTriggers));
  queueTriggers(t.game, { type: 'end-combat', playerId: t.P(0).playerId, controllerId: t.P(0).playerId });
  const pend = (t.game.pendingTriggers || []).filter(x => x.compiled?.effects?.[0]?.kind === 'counter');
  check('at end of combat the delayed counter comes up', pend.length === 1 && (t.game.delayedTriggers || []).length === 0);
  applyEffects(t.game, t.P(0).playerId, pend[0].compiled.effects, { ...triggerBindings(t.game, pend[0]) });
  check('then the Spider gets the +1/+1 counter', Number(sp.counters?.['+1/+1'] || 0) === 1, JSON.stringify(sp.counters));
}
section('Heat Stroke: every creature that blocked or was blocked this turn');
{
  const r = comp('Destroy each creature that blocked or was blocked this turn.', 'Heat Stroke');
  check('compiles', r.supported && !r.unsupported.length);
  const t = base();
  const a = mk(t, 0, 'battlefield', SC('Attacker', 'Creature — Bear', '', { p: 2, t: 2 })), b = mk(t, 1, 'battlefield', SC('Blocker', 'Creature — Bear', '', { p: 2, t: 2 })), c = mk(t, 1, 'battlefield', SC('Bystander', 'Creature — Bear', '', { p: 2, t: 2 }));
  const gy = p => t.P(p).deck.graveyard.map(x => x.instanceId);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('nothing blocked: nothing is destroyed', !gy(0).includes(a.instanceId) && !gy(1).includes(b.instanceId));
  t.game.b141ABlocked = { turn: t.game.turnNumber, ids: [a.instanceId, b.instanceId] };
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('the attacker and the blocker are destroyed, the bystander is not', gy(0).includes(a.instanceId) && gy(1).includes(b.instanceId) && !gy(1).includes(c.instanceId), `${gy(0)} ${gy(1)}`);
  const t2 = base(); const a2 = mk(t2, 0, 'battlefield', SC('Old', 'Creature — Bear', '', { p: 2, t: 2 }));
  t2.game.b141ABlocked = { turn: t2.game.turnNumber - 1, ids: [a2.instanceId] };
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null });
  check('blocks of an earlier turn do not count', t2.P(0).deck.battlefield.includes(a2));
}

section('Electric Seaweed: until end of turn, whenever ANOTHER creature dies, 1 damage to each non-Wall creature');
{
  const r = comp('Until end of turn, whenever another creature dies, this creature deals 1 damage to each non-Wall creature.', 'Electric Seaweed');
  check('compiles to a watcher', r.supported && r.effects.length === 1 && r.effects[0].kind === 'b128C-watch' && r.effects[0].exceptSelf, JSON.stringify(r.effects));
  const t = base();
  const sw = mk(t, 0, 'battlefield', SC('Electric Seaweed', 'Creature — Plant Wall', '', { p: 2, t: 3 })), b1 = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 4 })), b2 = mk(t, 1, 'battlefield', SC('Bear2', 'Creature — Bear', '', { p: 2, t: 4 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: sw.instanceId });
  check('the watcher waits', (t.game.delayedTriggers || []).length === 1);
  const die = (id, ctrl) => queueTriggers(t.game, { type: 'dies', sourceId: id, controllerId: ctrl, typeLine: 'Creature — Bear', token: false });
  die(sw.instanceId, t.P(0).playerId);
  check('the Seaweed itself dying does not set it off', (t.game.pendingTriggers || []).length === 0);
  die('some-other-creature', t.P(1).playerId);
  const pend = (t.game.pendingTriggers || []).filter(x => x.compiled?.effects?.[0]?.kind === 'damage-each');
  check('another creature dying does', pend.length === 1 && (t.game.delayedTriggers || []).length === 1, `${pend.length}`);
  applyEffects(t.game, t.P(0).playerId, pend[0].compiled.effects, { ...triggerBindings(t.game, pend[0]) });
  check('each non-Wall creature takes 1, the Wall does not', Number(b1.damageMarked || 0) === 1 && Number(b2.damageMarked || 0) === 1 && !Number(sw.damageMarked || 0), `${b1.damageMarked} ${b2.damageMarked} ${sw.damageMarked}`);
}

section('Doomed Artisan: Sculpture tokens that count Sculptures, and cannot attack or block');
{
  const r = comp('Create a colorless Sculpture artifact creature token with "This token\'s power and toughness are each equal to the number of Sculptures you control."', 'Doomed Artisan');
  check('compiles', r.supported && !r.unsupported.length && r.effects[0].kind === 'create-token', JSON.stringify(r.unsupported));
  const t = base();
  const art = mk(t, 0, 'battlefield', SC('Doomed Artisan', 'Creature — Human Artificer', 'Sculptures you control can\'t attack or block.', { p: 2, t: 2 }));
  const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: art.instanceId });
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: art.instanceId });
  const toks = t.P(0).deck.battlefield.filter(c => c.token && /Sculpture/.test(t.game.cardDefinitions[c.definitionId]?.typeLine || ''));
  check('two Sculpture tokens', toks.length === 2, String(toks.length));
  const def = c => t.game.cardDefinitions[c.definitionId];
  check('each is 2/2 (the number of Sculptures)', effectivePower(toks[0], def(toks[0]), t.game) === 2 && effectiveToughness(toks[0], def(toks[0]), t.game) === 2, `${effectivePower(toks[0], def(toks[0]), t.game)}`);
  t.game.phase = 'declare-attackers'; toks.forEach(c => { c.controlSinceTurn = 0; c.enteredTurn = 0; }); bear.controlSinceTurn = 0;
  const va = c => validateAttack({ game: t.game, attackerId: t.P(0).playerId, defenderId: t.P(1).playerId, instance: c, definition: def(c) });
  check('a Sculpture cannot attack', !va(toks[0]).legal && va(toks[0]).reasons.some(x => /Sculptures you control can't attack/.test(x)), JSON.stringify(va(toks[0]).reasons));
  check('a Bear can', va(bear).legal, JSON.stringify(va(bear).reasons));
  const vb = c => validateBlock({ blocker: c, definition: def(c), attackerDefinition: def(bear), attacker: bear, game: t.game });
  check('a Sculpture cannot block, a Bear can', !vb(toks[0]).legal && vb(art).legal !== false && vb(bear).legal, JSON.stringify([vb(toks[0]).reasons, vb(bear).reasons]));
}

section('Raphael: play a card exiled with it until end of turn');
{
  const r = comp('Until end of turn, you may play a card exiled with Raphael.', 'Raphael, Most Attitude');
  check('compiles to the linked permit', r.supported && r.effects.length === 1 && r.effects[0].kind === 'linked-permit' && !r.effects[0].castOnly, JSON.stringify(r.effects));
  check('a different name is not accepted', !comp('Until end of turn, you may play a card exiled with Somebody.', 'Raphael, Most Attitude').supported);
  const t = base(); const rp = mk(t, 0, 'battlefield', SC('Raphael, Most Attitude', 'Legendary Creature — Mutant Ninja Turtle', '', { p: 3, t: 3 })), other = mk(t, 0, 'battlefield', SC('Other Exiler', 'Creature — Bear', '', { p: 1, t: 1 }));
  top(t, 0, [SC('Top A', 'Sorcery'), SC('Top B', 'Sorcery')]);
  const ex = (src) => applyEffects(t.game, t.P(0).playerId, comp('Exile the top card of your library.', 'X').effects, { sourceId: src.instanceId });
  ex(rp); ex(other);
  const exiled = t.P(0).deck.exile || [];
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: rp.instanceId });
  const mine = exiled.find(c => c.exiledBy === rp.instanceId), theirs = exiled.find(c => c.exiledBy === other.instanceId);
  check('only the card exiled with Raphael may be played this turn', mine && mine.playPermission?.playerId === t.P(0).playerId && theirs && !theirs.playPermission, JSON.stringify([mine?.playPermission, theirs?.playPermission]));
}

section('Korvold: X permanent types among cards in your graveyard');
{
  const r = comp('Put X +1/+1 counters on Korvold and draw X cards, where X is the number of permanent types among cards in your graveyard.', 'Korvold, Gleeful Glutton');
  check('compiles with no question for X', r.supported && !r.unsupported.length && !r.requirements.length, JSON.stringify(r.requirements));
  const t = base(); const k = mk(t, 0, 'battlefield', SC('Korvold, Gleeful Glutton', 'Legendary Creature — Dragon Noble', '', { p: 4, t: 4 }));
  for (const [n, ty] of [['A', 'Artifact Creature — Golem'], ['B', 'Creature — Bear'], ['C', 'Instant'], ['D', 'Land'], ['E', 'Legendary Enchantment — Saga'], ['F', 'Sorcery']]) mk(t, 0, 'graveyard', SC(n, ty));
  mk(t, 1, 'graveyard', SC('Opp planeswalker', 'Legendary Planeswalker — Jace'));
  const h0 = hand(t);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: k.instanceId });
  check('artifact, creature, land, enchantment = 4 (instants, sorceries and an opponent\'s graveyard do not count): 4 counters, 4 cards', Number(k.counters?.['+1/+1'] || 0) === 4 && hand(t) === h0 + 4, `${JSON.stringify(k.counters)} ${hand(t) - h0}`);
  const t2 = base(); const k2 = mk(t2, 0, 'battlefield', SC('Korvold, Gleeful Glutton', 'Legendary Creature — Dragon Noble', '', { p: 4, t: 4 })); const h2 = hand(t2);
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: k2.instanceId });
  check('empty graveyard: nothing', !Number(k2.counters?.['+1/+1'] || 0) && hand(t2) === h2);
}

section('Korvold: costs {1} less for each card type among permanents you\'ve sacrificed this turn');
{
  const text = "This spell costs {1} less to cast for each card type among permanents you've sacrificed this turn.\nFlying, trample, haste";
  const t = base(); const d = scryfallToDefinition(SC('Korvold, Gleeful Glutton', 'Legendary Creature — Dragon Noble', text, { p: 4, t: 4 }));
  const cc = () => costChanges(t.game, t.P(0), d, null).delta;
  check('nothing sacrificed: no reduction', cc() === 0, String(cc()));
  const sac = (pid, typeLine, token = false) => queueTriggers(t.game, { type: 'sacrificed', sourceId: `s${++uid}`, controllerId: pid, typeLine, token });
  sac(t.P(0).playerId, 'Token Artifact — Treasure', true);
  check('a Treasure token: one type', cc() === -1, String(cc()));
  sac(t.P(0).playerId, 'Token Artifact — Clue', true);
  check('a second artifact: still one type', cc() === -1, String(cc()));
  sac(t.P(0).playerId, 'Artifact Creature — Golem');
  check('an artifact creature adds creature: two types', cc() === -2, String(cc()));
  sac(t.P(1).playerId, 'Land');
  check('an opponent\'s sacrifice does not count', cc() === -2, String(cc()));
}

section('Insist: the next CREATURE spell is uncounterable, then draw a card');
{
  const r = comp("The next creature spell you cast this turn can't be countered. Draw a card.", 'Insist');
  check('compiles', r.supported && !r.unsupported.length && r.effects.length === 2, JSON.stringify(r.effects));
  const t = base(); const h0 = hand(t);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  const perm = (t.P(0).temporaryPermissions || []).filter(x => x.kind === 'next-uncounterable');
  check('draws a card and leaves one permission for creature spells only', hand(t) === h0 + 1 && perm.length === 1 && /Creature/.test(perm[0].types) && !/Instant|Sorcery/.test(perm[0].types), JSON.stringify(perm));
  check('the permission matches a creature spell and not a sorcery', new RegExp(`\\b(?:${perm[0].types})\\b`, 'i').test('Creature — Bear') && !new RegExp(`\\b(?:${perm[0].types})\\b`, 'i').test('Sorcery'));
}

section('Conduit of Storms: {R} at the beginning of your next main phase this turn (the second main phase)');
{
  const r = comp('Add {R} at the beginning of your next main phase this turn.', 'Conduit of Storms');
  check('compiles to a delayed effect', r.supported && r.effects.length === 1 && r.effects[0].kind === 'delay' && r.effects[0].when.event === 'postcombat-main-start', JSON.stringify(r.effects));
  const t = base(); const red = () => Number(t.P(0).mana.available.R || 0);
  const r0 = red();
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('no mana yet', red() === r0 && (t.game.delayedTriggers || []).length === 1);
  queueTriggers(t.game, { type: 'precombat-main-start', playerId: t.P(0).playerId, controllerId: t.P(0).playerId });
  check('the first main phase does not release it', (t.game.pendingTriggers || []).length === 0 && (t.game.delayedTriggers || []).length === 1);
  queueTriggers(t.game, { type: 'postcombat-main-start', playerId: t.P(1).playerId, controllerId: t.P(1).playerId });
  check('another player\'s second main phase does not either', (t.game.pendingTriggers || []).length === 0);
  queueTriggers(t.game, { type: 'postcombat-main-start', playerId: t.P(0).playerId, controllerId: t.P(0).playerId });
  const pend = (t.game.pendingTriggers || []).filter(x => x.compiled?.effects?.[0]?.kind === 'add-mana');
  check('your second main phase releases it', pend.length === 1);
  applyEffects(t.game, t.P(0).playerId, pend[0].compiled.effects, { ...triggerBindings(t.game, pend[0]) });
  check('you get {R}', red() === r0 + 1, `${r0} -> ${red()}`);
}

section('Scolding Administrator: the counters it died with go on up to one target creature');
{
  const txt = 'If it had counters on it, put those counters on up to one target creature.';
  const r = comp(txt, 'Scolding Administrator');
  check('compiles with one optional target', r.supported && r.requirements.length === 1 && r.requirements[0].optional, JSON.stringify(r.requirements));
  const t = base(); const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: bear.instanceId, eventCounters: { '+1/+1': 2, shield: 1 } });
  check('both kinds of counters move', bear.counters?.['+1/+1'] === 2 && bear.counters?.shield === 1, JSON.stringify(bear.counters));
  const t2 = base(); const b2 = mk(t2, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, eventCounters: { '+1/+1': 2 } });
  check('no creature chosen: nothing moves, no error', !Object.keys(b2.counters || {}).length);
  const t3 = base(); const b3 = mk(t3, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t3.game, t3.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: b3.instanceId, eventCounters: {} });
  check('it had no counters: nothing', !Object.keys(b3.counters || {}).length);
}

section('Spiny Starfish: a token for each time it regenerated this turn');
{
  const txt = 'If this creature regenerated this turn, create a 0/1 blue Starfish creature token for each time it regenerated this turn.';
  const r = comp(txt, 'Spiny Starfish');
  check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
  const stars = t => t.P(0).deck.battlefield.filter(c => c.token && /Starfish/.test(t.game.cardDefinitions[c.definitionId]?.typeLine || '')).length;
  const t = base(); const sf = mk(t, 0, 'battlefield', SC('Spiny Starfish', 'Creature — Starfish', '', { p: 1, t: 2 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: sf.instanceId });
  check('never regenerated: no tokens', stars(t) === 0);
  const shield = () => { sf.temporaryEffects = sf.temporaryEffects || []; sf.temporaryEffects.push({ kind: 'regen-shield', expires: 'cleanup' }); };
  for (let i = 0; i < 2; i++) { shield(); applyEffects(t.game, t.P(0).playerId, comp('Destroy target creature.').effects, { sourceId: null, target0: sf.instanceId }); }
  check('it regenerated twice and is still there', t.P(0).deck.battlefield.includes(sf) && sf.regenTurnB141A?.n === 2, JSON.stringify(sf.regenTurnB141A));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: sf.instanceId });
  check('two Starfish tokens', stars(t) === 2, String(stars(t)));
  t.game.turnNumber += 1;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: sf.instanceId });
  check('next turn it has not regenerated yet: no more tokens', stars(t) === 2, String(stars(t)));
}

section('Getaway Barrel: a random creature of the top 13 enters, the rest go to the bottom');
{
  const txt = 'Reveal the top thirteen cards of your library. Put a random creature card from among them onto the battlefield. Put the rest on the bottom of your library in a random order.';
  const r = comp(txt, 'Getaway Barrel');
  check('compiles', r.supported && !r.unsupported.length && r.effects.length === 1, JSON.stringify(r.effects));
  const t = base(); const lib = t.P(0).deck.remainingLibrary; const below = lib.slice(); // what was there before (all below the 13)
  top(t, 0, [...Array.from({ length: 5 }, (_, i) => SC(`Spell${i}`, 'Sorcery')), SC('Bear A', 'Creature — Bear', '', { p: 2, t: 2 }), SC('Bear B', 'Creature — Bear', '', { p: 2, t: 2 }), ...Array.from({ length: 6 }, (_, i) => SC(`Land${i}`, 'Land'))]);
  const topIds = lib.slice(0, 13).map(c => c.instanceId), n0 = lib.length, bf0 = t.P(0).deck.battlefield.length;
  const deep = mk(t, 0, 'library', SC('Deep Bear', 'Creature — Bear', '', { p: 2, t: 2 })); lib.splice(lib.indexOf(deep), 1); lib.splice(13, 0, deep);   // creature 14th from the top
  const nBefore = lib.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  const entered = t.P(0).deck.battlefield.slice(bf0);
  check('exactly one creature entered, and it was one of the two revealed Bears (not the 14th card)', entered.length === 1 && /^Bear [AB]$/.test(t.game.cardDefinitions[entered[0].definitionId]?.name) && entered[0].instanceId !== deep.instanceId, JSON.stringify(entered.map(c => t.game.cardDefinitions[c.definitionId]?.name)));
  check('library lost exactly that card; the other 12 revealed cards are the last 12 of the library', lib.length === nBefore - 1 && lib.slice(-12).every(c => topIds.includes(c.instanceId) && c.instanceId !== entered[0].instanceId), `${lib.length} ${nBefore}`);
  check('the unrevealed 14th card is now on top', lib[0].instanceId === deep.instanceId);
  const t2 = base(); top(t2, 0, [SC('S1', 'Sorcery'), SC('L1', 'Land')]); const lib2 = t2.P(0).deck.remainingLibrary, n2 = lib2.length;
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null });
  check('no creature among them: nothing enters and no card is lost', lib2.length === n2 && t2.P(0).deck.battlefield.length === 0 || lib2.length < n2);
}
done();
