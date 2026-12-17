// Phase 14 batch 23 (agent A): popular by-hand cards (effects-b133A.js).   node tests/node/b170.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(23);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, definitionFor } from '../../src/engine/effects.js';
import { specialRows } from '../../src/game/legal.js';
import { effectivePower, effectiveToughness, cardHasKeyword as hasKw } from '../../src/engine/combat.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b170-def-${++uid}`;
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
const bf = (t, i) => t.P(i).deck.battlefield;

section('Assemble the Entmoot: reach counters on each created token');
{
  const text = 'Create three tapped X/X green Treefolk creature tokens, where X is the amount of life you gained this turn. Put a reach counter on each of them.';
  const r = comp(text); check('supported', r.supported && !r.unsupported.length, JSON.stringify(r));
  const t = base(); const before = bf(t, 0).length;
  mk(t, 0, 'battlefield', SC('Bystander', 'Creature — Bear', '', { p: 2, t: 2 }));
  t.game.gainedLifeTurn = { [t.P(0).playerId]: { turn: t.game.turnNumber, n: 4 } };
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  const toks = bf(t, 0).filter(c => /Treefolk/.test(c.definitionId));
  check('three Treefolk tokens, each with a reach counter, the bystander has none', toks.length === 3 && toks.every(c => c.counters?.reach === 1) && !bf(t, 0).some(c => /Bear|Bystander/.test(String(c.definitionId)) && c.counters?.reach), `${toks.length} ${JSON.stringify(toks.map(c => c.counters))}`);
  check('tokens enter tapped, 4/4 (life gained this turn)', toks.every(c => c.tapped) && toks.every(c => t.game.cardDefinitions[c.definitionId].power === 4));
  check('"each of them" after something that makes nothing stays by hand', !comp('Draw a card. Put a reach counter on each of them.').supported);
}

section('Intellectual Offering');
{
  const r = comp('Choose an opponent. You and that player each draw three cards. Choose an opponent. Untap all nonland permanents you control and all nonland permanents that player controls.', 'Intellectual Offering');
  check('supported with two opponent choices', r.supported && !r.unsupported.length && r.requirements.filter(q => q.kind === 'player').length === 2 && new Set(r.requirements.map(q => q.bind)).size === 2, JSON.stringify(r.requirements));
  const t = base(); const me = t.P(0), opp = t.P(1);
  const a = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Bear', '', { p: 1, t: 1 })); a.tapped = true;
  const l = mk(t, 0, 'battlefield', SC('Mine Land', 'Land')); l.tapped = true;
  const b = mk(t, 1, 'battlefield', SC('Theirs', 'Creature — Bear', '', { p: 1, t: 1 })); b.tapped = true;
  const h0 = me.deck.hand.length, h1 = opp.deck.hand.length;
  applyEffects(t.game, me.playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: opp.playerId, [r.requirements[1].bind]: opp.playerId });
  check('both players draw three', me.deck.hand.length === h0 + 3 && opp.deck.hand.length === h1 + 3, `${me.deck.hand.length - h0} ${opp.deck.hand.length - h1}`);
  check('nonland permanents of both untap, lands stay tapped', !a.tapped && !b.tapped && l.tapped);
  const c = comp('Choose an opponent. You and that player each draw three cards.');
  check('draw alone: a single opponent requirement', c.supported && c.requirements.length === 1);
}

section('Killian: tap up to one target creature and goad it');
{
  const r = comp('Tap up to one target creature and goad it.', 'Killian');
  check('supported, one optional target', r.supported && r.requirements.length === 1 && r.requirements[0].optional === true, JSON.stringify(r));
  const t = base(); const v = mk(t, 1, 'battlefield', SC('Victim', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: v.instanceId });
  check('target tapped and goaded', v.tapped && (v.temporaryEffects || []).some(e => e.kind === 'goad'), JSON.stringify(v.temporaryEffects));
  const t2 = base(); const v2 = mk(t2, 1, 'battlefield', SC('Victim', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null });
  check('no target chosen: nothing happens', !v2.tapped && !(v2.temporaryEffects || []).length);
  check('plain "tap it and goad that creature" wording not swallowed', !/b133A/.test(JSON.stringify(comp('Tap target creature and goad it.').effects)));
}

section('Kinscaer Sentry: creature card with mana value X or less from hand, tapped and attacking');
{
  const r = comp('You may put a creature card with mana value X or less from your hand onto the battlefield tapped and attacking, where X is the number of attacking creatures you control.', 'Kinscaer Sentry');
  check('supported', r.supported && !r.unsupported.length && r.requirements[0]?.kind === 'hand-card', JSON.stringify(r));
  for (const [mv, n, enters] of [[2, 2, true], [3, 2, false], [1, 1, true]]) {
    const t = base(); const me = t.P(0);
    const atk = []; for (let i = 0; i < n; i++) { const a = mk(t, 0, 'battlefield', SC('Atk' + i, 'Creature — Bear', '', { p: 1, t: 1 })); atk.push({ playerId: me.playerId, instanceId: a.instanceId, defenderId: t.P(1).playerId }); }
    t.game.combatState = { attackers: atk, defenders: [t.P(1).playerId], blocks: {} };
    const big = mk(t, 0, 'hand', SC('Hand Guy', 'Creature — Bear', '', { p: 3, t: 3, cmc: mv }));
    applyEffects(t.game, me.playerId, r.effects, { sourceId: null, handCard0: big.instanceId });
    const on = me.deck.battlefield.some(c => c.instanceId === big.instanceId);
    check(`mana value ${mv} with ${n} attackers: ${enters ? 'enters' : 'stays in hand'}`, on === enters && me.deck.hand.some(c => c.instanceId === big.instanceId) === !enters);
    if (enters) check('enters tapped', big.tapped === true);
  }
  const t = base(); const me = t.P(0); const land = mk(t, 0, 'hand', SC('Hand Land', 'Land'));
  t.game.combatState = { attackers: [], defenders: [], blocks: {} };
  applyEffects(t.game, me.playerId, r.effects, { sourceId: null, handCard0: land.instanceId });
  check('a non-creature card is never put onto the battlefield', !me.deck.battlefield.some(c => c.instanceId === land.instanceId));
  applyEffects(t.game, me.playerId, r.effects, { sourceId: null, handCard0: null });
  check('choosing nothing is fine', true);
}

section('Mu Yanling: a 3/2 Vehicle token with crew 1');
{
  const r = comp('Create a 3/2 colorless Vehicle artifact token with crew 1.', 'Mu Yanling, Wind Rider');
  check('supported', r.supported && !r.unsupported.length, JSON.stringify(r));
  const t = base(); const me = t.P(0);
  mk(t, 0, 'battlefield', SC('Crewmate', 'Creature — Bear', '', { p: 1, t: 1 }));
  applyEffects(t.game, me.playerId, r.effects, { sourceId: null });
  const v = me.deck.battlefield.find(c => /Vehicle/.test(String(c.definitionId)));
  const d = v && t.game.cardDefinitions[v.definitionId];
  check('token is a 3/2 colorless artifact Vehicle, not a creature', !!d && /Artifact — Vehicle/.test(d.typeLine) && !/Creature/.test(d.typeLine) && d.power === 3 && d.toughness === 2 && !(d.colors || []).length, JSON.stringify(d));
  const rows = v ? specialRows(t.game, me, v) : [];
  check('it offers a Crew 1 action', rows.some(x => x.ability?.special === 'crew' && x.legal), JSON.stringify(rows).slice(0, 300));
}

section('Carnage: returned creature must attack and is sacrificed on combat damage to a player');
{
  const text = 'Return target creature card with mana value 3 or less from your graveyard to the battlefield. It gains "This creature attacks each combat if able" and "When this creature deals combat damage to a player, sacrifice it."';
  const r = comp(text, 'Carnage, Crimson Chaos');
  check('supported', r.supported && !r.unsupported.length && r.requirements.length === 1, JSON.stringify(r));
  const t = base(); const me = t.P(0);
  const g = mk(t, 0, 'graveyard', SC('Dead Bear', 'Creature — Bear', '', { p: 2, t: 2, cmc: 2 }));
  const other = mk(t, 0, 'battlefield', SC('Bystander', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t.game, me.playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: g.instanceId });
  const now = me.deck.battlefield.find(c => c.instanceId === g.instanceId);
  check('returned creature is on the battlefield', !!now);
  check('it must attack each combat', (now?.temporaryEffects || []).some(e => e.kind === 'combat-restriction' && e.restriction === 'must-attack' && e.expires === 'permanent'));
  check('it has the sacrifice trigger', (now?.grantedText || []).some(x => /deals combat damage to a player, sacrifice it/i.test(x)));
  check('the bystander gets neither', !(other.temporaryEffects || []).length && !(other.grantedText || []).length);
  check('a bare "It gains …" with no return before it stays by hand', !comp('It gains "This creature attacks each combat if able" and "When this creature deals combat damage to a player, sacrifice it."').supported);
}

section('Aveline de Grandpré: that many counters on the creature that dealt the damage');
{
  const r = comp('Put that many +1/+1 counters on that creature.', 'Aveline de Grandpré');
  check('supported, counters on the event card with the event amount', r.supported && r.effects[0].bind === 'eventCard' && r.effects[0].amount?.bind === 'eventAmount', JSON.stringify(r.effects));
  const t = base(); const me = t.P(0), opp = t.P(1);
  const av = mk(t, 0, 'battlefield', SC('Aveline de Grandpré', 'Legendary Creature — Human Assassin', 'Deathtouch\nWhenever a creature you control with deathtouch deals combat damage to a player, put that many +1/+1 counters on that creature.', { p: 2, t: 4, keywords: ['Deathtouch'] }));
  const dt = mk(t, 0, 'battlefield', SC('Snake', 'Creature — Snake', 'Deathtouch', { p: 1, t: 1, keywords: ['Deathtouch'] }));
  const plain1 = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const ev = c => ({ type: 'combat-damage-player', sourceId: c.instanceId, controllerId: me.playerId, playerId: opp.playerId, amount: 3 });
  const fired = queueTriggers(t.game, ev(dt)) || [];
  check('a deathtouch creature hitting a player fires the trigger once', fired.filter(x => (x.sourceId || x.card?.instanceId) === av.instanceId).length === 1);
  const b = triggerBindings(t.game, { sourceId: av.instanceId, event: ev(dt) });
  applyEffects(t.game, me.playerId, r.effects, { ...b, sourceId: av.instanceId });
  check('the damaging creature (not Aveline) gets 3 counters', dt.counters?.['+1/+1'] === 3 && !av.counters?.['+1/+1'], JSON.stringify([dt.counters, av.counters]));
  const none = (queueTriggers(t.game, ev(plain1)) || []).filter(x => (x.sourceId || x.card?.instanceId) === av.instanceId).length;
  check('a creature without deathtouch does not fire it', none === 0);
}

section('Lita / Mu Yanling: named Vehicle token with a keyword and crew');
{
  const r = comp('Create a 5/5 colorless Vehicle artifact token named Zeppelin with flying and crew 3.', 'Lita, Mechanical Engineer');
  check('supported', r.supported && !r.unsupported.length, JSON.stringify(r));
  const t = base(); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  const v = bf(t, 0).find(c => /Zeppelin/.test(String(c.definitionId))), d = v && t.game.cardDefinitions[v.definitionId];
  check('5/5 flying Zeppelin Vehicle with crew 3', !!d && d.name === 'Zeppelin' && d.power === 5 && d.toughness === 5 && /Vehicle/.test(d.typeLine) && !/Creature/.test(d.typeLine) && /Flying/i.test((d.keywords || []).join()) && /Crew 3/.test(d.oracleText), JSON.stringify(d));
}

section('Sight of the Scalelords / Resistance Reunited: sets chosen by toughness and equipment');
{
  const r = comp('Creatures you control with toughness 4 or greater get +2/+2 and gain vigilance until end of turn.', 'Sight of the Scalelords');
  check('supported', r.supported && !r.unsupported.length && r.effects.length === 2, JSON.stringify(r));
  const t = base(); const big = mk(t, 0, 'battlefield', SC('Big', 'Creature — Wall', '', { p: 0, t: 4 })), small = mk(t, 0, 'battlefield', SC('Small', 'Creature — Bear', '', { p: 2, t: 3 })), theirs = mk(t, 1, 'battlefield', SC('Theirs', 'Creature — Wall', '', { p: 0, t: 5 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  const pt = c => (c.temporaryEffects || []).filter(e => e.kind === 'pt' || e.kind === 'pump').length + (c.temporaryEffects || []).filter(e => e.kind === 'keyword').length;
  check('only my toughness-4 creature is pumped and gains vigilance', pt(big) === 2 && pt(small) === 0 && pt(theirs) === 0, JSON.stringify([big.temporaryEffects, small.temporaryEffects, theirs.temporaryEffects]));
  const e = comp('Equipped creatures you control gain indestructible until end of turn.');
  const t2 = base(); const a = mk(t2, 0, 'battlefield', SC('Armed', 'Creature — Bear', '', { p: 2, t: 2 })), b = mk(t2, 0, 'battlefield', SC('Bare', 'Creature — Bear', '', { p: 2, t: 2 }));
  const eq = mk(t2, 0, 'battlefield', SC('Sword', 'Artifact — Equipment')); eq.attachedTo = a.instanceId;
  applyEffects(t2.game, t2.P(0).playerId, e.effects, { sourceId: null });
  check('only the equipped creature gains indestructible', (a.temporaryEffects || []).some(x => x.keyword === 'indestructible') && !(b.temporaryEffects || []).length, JSON.stringify([a.temporaryEffects, b.temporaryEffects]));
}

section('Werewolf Pack Leader: base 5/3, trample, Werewolf until end of turn');
{
  const r = comp('Until end of turn, this creature has base power and toughness 5/3, gains trample, and is a Werewolf.', 'Werewolf Pack Leader');
  check('supported', r.supported && r.effects[0]?.kind === 'animate' && r.effects[0].bind === 'sourceId', JSON.stringify(r.effects));
  const t = base(); const w = mk(t, 0, 'battlefield', SC('Werewolf Pack Leader', 'Creature — Human Werewolf', '', { p: 3, t: 3 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: w.instanceId });
  const dw = definitionFor(t.game, w); check('it is 5/3 with trample, still a Human Werewolf', effectivePower(w, dw, t.game) === 5 && hasKw(w, dw, 'trample') && /Werewolf/.test(dw.typeLine));
  check('"is a Werewolf" does not appear for another card name wording', !comp('Until end of turn, this creature has base power and toughness 5/3, gains trample, and is a Goblinoid.').supported);
}

section('Yorvo: another counter only when the entering creature has more power');
{
  const r = comp("Then if that creature's power is greater than Yorvo's power, put another +1/+1 counter on Yorvo.", 'Yorvo, Lord of Garenbrig');
  check('supported', r.supported && r.effects[0]?.kind === 'b133A-power-more-counter', JSON.stringify(r.effects));
  for (const [pw, extra] of [[7, 1], [4, 0], [5, 0]]) {
    const t = base(); const y = mk(t, 0, 'battlefield', SC('Yorvo, Lord of Garenbrig', 'Legendary Creature — Giant Noble', '', { p: 0, t: 0 })); y.counters = { '+1/+1': 5 };
    const n = mk(t, 0, 'battlefield', SC('Newcomer', 'Creature — Elf', '', { p: pw, t: 2 }));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: y.instanceId, eventCard: n.instanceId });
    check(`power ${pw} vs Yorvo 5: ${extra ? 'one more counter' : 'no counter'}`, (y.counters['+1/+1'] || 0) === 5 + extra);
  }
}

section("Krydle of Baldur's Gate: the damaged player loses and mills, you gain and scry");
{
  const r = comp('That player loses 1 life and mills a card, then you gain 1 life and scry 1.', "Krydle of Baldur's Gate");
  check('supported with a scry for you', r.supported && !r.unsupported.length && r.requirements.length === 1 && r.requirements[0].kind === 'scry', JSON.stringify(r));
  const t = base(); const me = t.P(0), opp = t.P(1); const l0 = me.life, o0 = opp.life, g0 = opp.deck.graveyard.length, mg0 = me.deck.graveyard.length;
  applyEffects(t.game, me.playerId, r.effects, { sourceId: null, eventPlayer: opp.playerId, scry0: { top: me.deck.remainingLibrary.slice(0, 1).map(c => c.instanceId), bottom: [] } });
  check('opponent -1 life and mills one; I gain 1 and mill nothing', opp.life === o0 - 1 && opp.deck.graveyard.length === g0 + 1 && me.life === l0 + 1 && me.deck.graveyard.length === mg0, `${opp.life - o0} ${opp.deck.graveyard.length - g0} ${me.life - l0} ${me.deck.graveyard.length - mg0}`);
}

section('energy equal to a count (Peema Aether-Seer, Scurry of Gremlins)');
{
  const r = comp('You get an amount of {E} equal to the greatest power among creatures you control.', 'Peema Aether-Seer');
  check('supported', r.supported && r.effects[0]?.kind === 'player-counter' && r.effects[0].counter === 'energy', JSON.stringify(r.effects));
  const t = base(); mk(t, 0, 'battlefield', SC('Big', 'Creature — Bear', '', { p: 5, t: 5 })); mk(t, 0, 'battlefield', SC('Small', 'Creature — Bear', '', { p: 2, t: 2 })); mk(t, 1, 'battlefield', SC('Theirs', 'Creature — Bear', '', { p: 9, t: 9 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('5 energy (my greatest power, not the opponent\'s 9)', (t.P(0).energy ?? t.P(0).counters?.energy) === 5, JSON.stringify([t.P(0).energy, t.P(0).counters]));
  const r2 = comp('Then you get an amount of {E} equal to the number of creatures you control.', 'Scurry of Gremlins');
  const t2 = base(); mk(t2, 0, 'battlefield', SC('A', 'Creature — Bear', '', { p: 1, t: 1 })); mk(t2, 0, 'battlefield', SC('B', 'Creature — Bear', '', { p: 1, t: 1 })); mk(t2, 1, 'battlefield', SC('C', 'Creature — Bear', '', { p: 1, t: 1 }));
  applyEffects(t2.game, t2.P(0).playerId, r2.effects, { sourceId: null });
  check('2 energy', (t2.P(0).energy ?? t2.P(0).counters?.energy) === 2);
}

section('Dawnstrike Vanguard / Tales of the Ancestors / Gor Muldrak');
{
  const r = comp('Put a +1/+1 counter on each creature you control other than this creature.', 'Dawnstrike Vanguard');
  const t = base(); const me = mk(t, 0, 'battlefield', SC('Dawnstrike Vanguard', 'Creature — Human Knight', '', { p: 6, t: 6 })), a = mk(t, 0, 'battlefield', SC('A', 'Creature — Bear', '', { p: 1, t: 1 })), o = mk(t, 1, 'battlefield', SC('Opp', 'Creature — Bear', '', { p: 1, t: 1 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: me.instanceId });
  check('others you control get a counter; the source and the opponent\'s do not', a.counters?.['+1/+1'] === 1 && !me.counters?.['+1/+1'] && !o.counters?.['+1/+1']);
  const tl = comp('Each player with fewer cards in hand than the player with the most cards in hand draws cards equal to the difference.', 'Tales of the Ancestors');
  const t2 = base(); const h0 = t2.P(0).deck.hand, h1 = t2.P(1).deck.hand;
  for (let i = 0; i < 5; i++) mk(t2, 0, 'hand', SC('H' + i, 'Land')); for (let i = 0; i < 2; i++) mk(t2, 1, 'hand', SC('G' + i, 'Land'));
  const n0 = t2.P(0).deck.hand.length, n1 = t2.P(1).deck.hand.length;
  applyEffects(t2.game, t2.P(0).playerId, tl.effects, { sourceId: null });
  check('the smaller hand draws up to the biggest; the biggest draws nothing', t2.P(0).deck.hand.length === n0 && t2.P(1).deck.hand.length === n0, `${n0} ${n1} -> ${t2.P(0).deck.hand.length} ${t2.P(1).deck.hand.length}`);
  const gm = comp('Each player who controls the fewest creatures creates a 4/3 blue Salamander Warrior creature token.', 'Gor Muldrak, Amphinologist');
  const t3 = base(); mk(t3, 0, 'battlefield', SC('A', 'Creature — Bear', '', { p: 1, t: 1 })); mk(t3, 0, 'battlefield', SC('B', 'Creature — Bear', '', { p: 1, t: 1 })); mk(t3, 1, 'battlefield', SC('C', 'Creature — Bear', '', { p: 1, t: 1 }));
  applyEffects(t3.game, t3.P(0).playerId, gm.effects, { sourceId: null });
  const sal = i => t3.P(i).deck.battlefield.filter(c => /Salamander/.test(String(t3.game.cardDefinitions[c.definitionId]?.typeLine))).length;
  check('only the player with fewer creatures gets the token', sal(0) === 0 && sal(1) === 1, `${sal(0)} ${sal(1)}`);
  const t4 = base(); applyEffects(t4.game, t4.P(0).playerId, gm.effects, { sourceId: null });
  check('tied (both none): both get one', [0, 1].every(i => t4.P(i).deck.battlefield.some(c => /Salamander/.test(String(t4.game.cardDefinitions[c.definitionId]?.typeLine)))));
}

section('Battle of Wolf 359 / Dead of Winter: non-X creatures only');
{
  const r = comp('All nonartifact creatures get -X/-X until end of turn, where X is the number of artifact creatures you control.', 'Battle of Wolf 359');
  check('supported', r.supported && r.effects.length === 2, JSON.stringify(r.effects));
  const t = base(); const art = mk(t, 0, 'battlefield', SC('Golem', 'Artifact Creature — Golem', '', { p: 3, t: 3 })), art2 = mk(t, 0, 'battlefield', SC('Golem2', 'Artifact Creature — Golem', '', { p: 3, t: 3 })), bear = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), big = mk(t, 1, 'battlefield', SC('Big', 'Creature — Bear', '', { p: 4, t: 4 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  const alive = c => [...t.P(0).deck.battlefield, ...t.P(1).deck.battlefield].some(x => x.instanceId === c.instanceId);
  const d = c => t.game.cardDefinitions[c.definitionId]; check('2 artifact creatures: the 2/2 bear is 0/0 (dies), the 4/4 is 2/2, the artifacts are untouched', (!alive(bear) || effectiveToughness(bear, d(bear), t.game) === 0) && alive(big) && alive(art) && alive(art2) && effectiveToughness(art, d(art), t.game) === 3 && effectivePower(big, t.game.cardDefinitions[big.definitionId], t.game) === 2 && effectivePower(art, t.game.cardDefinitions[art.definitionId], t.game) === 3);
}

{
  const r = comp('All nonsnow creatures get -X/-X until end of turn, where X is the number of snow permanents you control.', 'Dead of Winter');
  const t = base(); mk(t, 0, 'battlefield', SC('Snowy Land', 'Snow Land')); mk(t, 0, 'battlefield', SC('Snowy Land 2', 'Basic Snow Land — Forest'));
  const sn = mk(t, 1, 'battlefield', SC('Frost', 'Snow Creature — Elemental', '', { p: 3, t: 3 })), pl = mk(t, 1, 'battlefield', SC('Plain', 'Creature — Bear', '', { p: 3, t: 3 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  const d = c => t.game.cardDefinitions[c.definitionId];
  check('two snow permanents: the snow creature stays 3/3, the plain one is 1/1', effectiveToughness(sn, d(sn), t.game) === 3 && effectiveToughness(pl, d(pl), t.game) === 1, `${effectiveToughness(sn, d(sn), t.game)} ${effectiveToughness(pl, d(pl), t.game)}`);
}

section('Anthropological Mission: discard unless three or more quest counters');
{
  const text = 'Put a quest counter on this enchantment. Draw a card. Then discard a card unless this enchantment has three or more quest counters on it.';
  const r = comp(text, 'Anthropological Mission');
  check('supported, discard asked only when it will happen', r.supported && r.requirements.length === 1 && r.requirements[0].onlyIf?.negate === true && r.requirements[0].onlyIf.min === 2, JSON.stringify(r.requirements));
  for (const [have, discards] of [[0, true], [1, true], [2, false], [5, false]]) {
    const t = base(); const src = mk(t, 0, 'battlefield', SC('Anthropological Mission', 'Enchantment')); src.counters = { quest: have };
    const h = mk(t, 0, 'hand', SC('Pitch', 'Land')); const n0 = t.P(0).deck.hand.length;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId, discardCards0: discards ? [h.instanceId] : [] });
    check(`${have} counters before: counter added, ${discards ? 'discards' : 'keeps the card'}`, src.counters.quest === have + 1 && t.P(0).deck.hand.length === (discards ? n0 : n0 + 1), `${t.P(0).deck.hand.length - n0}`);
  }
}

done();
