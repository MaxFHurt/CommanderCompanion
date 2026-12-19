// Phase 14 batch 28 (agent A): popular by-hand cards (effects-b138A.js).   node tests/node/b185.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(28);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, locateCardInGame, definitionFor, moveCard, conditionHolds } from '../../src/engine/effects.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { castModes } from '../../src/game/casting.js';
import { castText } from '../../src/game/ops.js';
import { effectivePower, cardHasKeyword } from '../../src/engine/combat.js';
import { queueTriggers, resolveTrigger } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b185-def-${++uid}`;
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
const bf = (t, i) => t.P(i).deck.battlefield, gy = (t, i) => t.P(i).deck.graveyard, lib = (t, i) => t.P(i).deck.remainingLibrary;
const top = (t, i, cards) => { const l = t.P(i).deck.remainingLibrary; for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); l.splice(l.indexOf(c), 1); l.unshift(c); } };
const give = (t, i, n, zone) => { for (let k = 0; k < n; k++) mk(t, i, zone, SC(`Filler ${++uid}`, 'Instant')); };

section('Haunt the Network: tokens first, then X = artifacts I control, lost by the chosen opponent');
{
  const txt = 'Choose target opponent. Create two 1/1 colorless Thopter artifact creature tokens with flying. Then the chosen player loses X life and you gain X life, where X is the number of artifacts you control.';
  const r = comp(txt, 'Haunt the Network'); check('supported', r.supported && !r.unsupported.length && r.requirements.length === 1 && r.requirements[0].kind === 'player', JSON.stringify(r.unsupported));
  const t = base(); mk(t, 0, 'battlefield', SC('Relic', 'Artifact')); mk(t, 1, 'battlefield', SC('Opp Relic', 'Artifact'));
  const me = t.P(0).life, opp = t.P(1).life, other = t.P(0).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, player0: t.P(1).playerId });
  check('the target loses 3 (own Relic + 2 Thopters; not the opponent\'s artifact)', t.P(1).life === opp - 3, `${opp} -> ${t.P(1).life}`);
  check('I gain 3', t.P(0).life === me + 3, `${me} -> ${t.P(0).life}`);
  check('two Thopters made', bf(t, 0).filter(c => c.token).length === 2);
}

section('Dark Dabbling: spell mastery regenerates every OTHER creature I control');
{
  const txt = 'Regenerate target creature. Draw a card. Spell mastery — If there are two or more instant and/or sorcery cards in your graveyard, also regenerate each other creature you control.';
  const r = comp(txt, 'Dark Dabbling'); check('supported', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
  const shields = c => (c.temporaryEffects || []).filter(e => e.kind === 'regen-shield').length;
  for (const mastery of [false, true]) {
    const t = base(); const a = mk(t, 0, 'battlefield', SC('A', 'Creature — Bear', '', { p: 2, t: 2 })), b = mk(t, 0, 'battlefield', SC('B', 'Creature — Bear', '', { p: 2, t: 2 })), o = mk(t, 1, 'battlefield', SC('O', 'Creature — Bear', '', { p: 2, t: 2 }));
    for (let k = 0; k < (mastery ? 2 : 1); k++) mk(t, 0, 'graveyard', SC(`Spell ${k}`, 'Instant'));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: a.instanceId });
    check(`mastery ${mastery}: the target has one shield`, shields(a) === 1, `${shields(a)}`);
    check(`mastery ${mastery}: my other creature ${mastery ? 'has' : 'has no'} shield`, shields(b) === (mastery ? 1 : 0), `${shields(b)}`);
    check(`mastery ${mastery}: opponent's creature has none`, shields(o) === 0);
  }
  const t = base(); const o = mk(t, 1, 'battlefield', SC('O', 'Creature — Bear', '', { p: 2, t: 2 })), b = mk(t, 0, 'battlefield', SC('B', 'Creature — Bear', '', { p: 2, t: 2 }));
  mk(t, 0, 'graveyard', SC('S1', 'Instant')); mk(t, 0, 'graveyard', SC('S2', 'Sorcery'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: o.instanceId });
  check('targeting an opponent creature: it has one shield, mine get one each', shields(o) === 1 && shields(b) === 1, `${shields(o)} ${shields(b)}`);
}

section('Gutless Plunderer: up to one of the top three back on top, the rest to the graveyard');
{
  const txt = 'Look at the top three cards of your library. You may put one of those cards back on top of your library. Put the rest into your graveyard.';
  const r = comp(txt, 'Gutless Plunderer'); check('supported', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
  for (const keep of [true, false]) {
    const t = base(); top(t, 0, [SC('One', 'Instant'), SC('Two', 'Instant'), SC('Three', 'Instant')]);
    const [c1, c2, c3] = lib(t, 0).slice(0, 3), g0 = gy(t, 0).length, l0 = lib(t, 0).length;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, dig0: { groups: [keep ? [c2.instanceId] : []], rest: keep ? [c1.instanceId, c3.instanceId] : [c1.instanceId, c2.instanceId, c3.instanceId] } });
    check(keep ? 'kept one: it is on top, two in the graveyard' : 'kept none: all three in the graveyard', keep ? lib(t, 0)[0] === c2 && gy(t, 0).length === g0 + 2 && lib(t, 0).length === l0 - 2 : gy(t, 0).length === g0 + 3 && lib(t, 0).length === l0 - 3, `${gy(t, 0).length - g0} milled, top ${lib(t, 0)[0]?.instanceId === c2.instanceId}`);
  }
}

section('Gutless Plunderer (Raid): nothing happens unless I attacked this turn');
{
  const r = comp('If you attacked this turn, look at the top three cards of your library. You may put one of those cards back on top of your library. Put the rest into your graveyard.', 'Gutless Plunderer');
  check('supported, the pick question carries the Raid gate', r.supported && !r.unsupported.length && r.requirements[0]?.onlyIf?.test, JSON.stringify(r.unsupported));
  const t = base(); top(t, 0, [SC('One', 'Instant'), SC('Two', 'Instant'), SC('Three', 'Instant')]); const g0 = gy(t, 0).length;
  const ids = lib(t, 0).slice(0, 3).map(c => c.instanceId);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, dig0: { groups: [[]], rest: ids } });
  check('did not attack: nothing is milled', gy(t, 0).length === g0);
}

section('Anticognition: pay {2}, unless an opponent has eight cards in the graveyard (then counter and scry 2)');
{
  const txt = 'Counter target creature or planeswalker spell unless its controller pays {2}. If an opponent has eight or more cards in their graveyard, instead counter that spell, then scry 2.';
  const r = comp(txt, 'Anticognition'); check('supported', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
  const [u, c, cd, sc] = r.effects;
  check('shape: unless-pays (skips counter, gate, scry), counter, gate, scry', u.kind === 'unless-pays' && u.skip === 3 && c.kind === 'counter-spell' && cd.test === 'b138A-opp-grave' && sc.kind === 'scry', JSON.stringify(r.effects.map(e => e.kind)));
  check('the scry is asked only with the gate', r.requirements.find(q => q.kind === 'scry')?.onlyIf?.test === 'b138A-opp-grave');
  const t = base(); give(t, 1, 7, 'graveyard');
  check('seven cards: gate false', !conditionHolds(t.game, t.P(0).playerId, cd, {}));
  give(t, 1, 1, 'graveyard');
  check('eight cards in an opponent\'s graveyard: gate true', conditionHolds(t.game, t.P(0).playerId, cd, {}));
  const t2 = base(); give(t2, 0, 9, 'graveyard');
  check('eight cards in MY graveyard: gate false (an opponent\'s is what counts)', !conditionHolds(t2.game, t2.P(0).playerId, cd, {}));
  // the paths, with markers standing for the counter (draw a card) and the scry (gain a life): a spell on the stack is not needed
  const fx = [u, { kind: 'draw', scope: 'you', amount: 1 }, cd, { kind: 'life', scope: 'you', amount: 1, deltaSign: 1 }];
  for (const [gap, paid, drew, life] of [[8, false, 1, 1], [8, true, 0, 0], [3, false, 1, 0], [3, true, 0, 0]]) {
    const tt = base(); give(tt, 1, gap, 'graveyard'); const h0 = tt.P(0).deck.hand.length, l0 = tt.P(0).life;
    applyEffects(tt.game, tt.P(0).playerId, fx, { sourceId: null, unlessPaid: paid, eventPlayer: tt.P(1).playerId });
    check(`${gap} cards, ${paid ? 'paid' : 'unpaid'}: ${drew ? 'counter' : 'no counter'}, ${life ? 'scry' : 'no scry'}`, tt.P(0).deck.hand.length === h0 + drew && tt.P(0).life === l0 + life, `${tt.P(0).deck.hand.length - h0} ${tt.P(0).life - l0}`);
  }
}

section('Lyra, Tolarian Archangel: until end of turn, SELF combat damage to a player draws two');
{
  const txt = 'Until end of turn, whenever Lyra deals combat damage to a player, draw two cards.';
  const r = comp(txt, 'Lyra, Tolarian Archangel'); check('supported', r.supported && !r.unsupported.length && r.effects[0].kind === 'b128C-watch' && r.effects[0].self, JSON.stringify(r.unsupported));
  const t = base(); const G = t.game;
  const lyra = mk(t, 0, 'battlefield', SC('Lyra, Tolarian Archangel', 'Legendary Creature — Angel Wizard', '', { p: 3, t: 3 })), other = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), oppC = mk(t, 1, 'battlefield', SC('Opp', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(G, t.P(0).playerId, r.effects, { sourceId: lyra.instanceId, onEvent: e => queueTriggers(G, e) });
  queueTriggers(G, { type: 'combat-damage-player', sourceId: other.instanceId, controllerId: t.P(0).playerId, playerId: t.P(1).playerId, amount: 2, power: 2 });
  check('another creature of mine does not trigger it', !(G.pendingTriggers || []).length);
  queueTriggers(G, { type: 'combat-damage-player', sourceId: oppC.instanceId, controllerId: t.P(1).playerId, playerId: t.P(0).playerId, amount: 2, power: 2 });
  check('an opponent creature does not trigger it', !(G.pendingTriggers || []).length);
  const h0 = t.P(0).deck.hand.length;
  queueTriggers(G, { type: 'combat-damage-player', sourceId: lyra.instanceId, controllerId: t.P(0).playerId, playerId: t.P(1).playerId, amount: 3, power: 3 });
  check('Lyra\'s damage triggers once', (G.pendingTriggers || []).length === 1);
  for (const row of G.pendingTriggers.splice(0)) resolveTrigger(G, row, triggerBindings(G, row));
  check('draws two', t.P(0).deck.hand.length === h0 + 2, `${h0} -> ${t.P(0).deck.hand.length}`);
  check('the watcher stays (second damage step)', G.delayedTriggers.length === 1);
  G.turnNumber = Number(G.turnNumber || 0) + 1;
  queueTriggers(G, { type: 'combat-damage-player', sourceId: lyra.instanceId, controllerId: t.P(0).playerId, playerId: t.P(1).playerId, amount: 3, power: 3 });
  check('next turn it is over', !(G.pendingTriggers || []).length);
}
section('Perigee Beckoner: the pumped creature that dies this turn comes back tapped; another creature does not');
{
  const txt = 'Until end of turn, another target creature you control gets +2/+0 and gains "When this creature dies, return it to the battlefield tapped under its owner\'s control."';
  const r = comp(txt, 'Perigee Beckoner'); check('supported', r.supported && !r.unsupported.length && r.requirements[0]?.notSource, JSON.stringify(r.unsupported));
  const t = base(); const G = t.game;
  const src = mk(t, 0, 'battlefield', SC('Perigee Beckoner', 'Creature — Horror', '', { p: 4, t: 4 })), a = mk(t, 0, 'battlefield', SC('A', 'Creature — Bear', '', { p: 2, t: 2 })), b = mk(t, 0, 'battlefield', SC('B', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(G, t.P(0).playerId, r.effects, { sourceId: src.instanceId, target0: a.instanceId, onEvent: e => queueTriggers(G, e) });
  moveCard(G, b.instanceId, 'graveyard', { onEvent: e => queueTriggers(G, e) });
  check('another creature dying does not return', !(G.pendingTriggers || []).length && !bf(t, 0).some(c => c.instanceId === b.instanceId));
  moveCard(G, a.instanceId, 'graveyard', { onEvent: e => queueTriggers(G, e) });
  check('the target dying queues the return', (G.pendingTriggers || []).length === 1);
  for (const row of G.pendingTriggers.splice(0)) resolveTrigger(G, row, triggerBindings(G, row));
  const back = bf(t, 0).find(c => c.name === 'A' || G.cardDefinitions[c.definitionId]?.name === 'A');
  check('it is back on the battlefield, tapped, under its owner', !!back && back.tapped && back.controllerId !== t.P(1).playerId, JSON.stringify(back && [back.tapped, back.zone]));
}

section('Bounty of the Luxa: flood counters removed; none removed -> a counter and a card, otherwise {C}{G}{U}');
{
  const txt = 'Remove all flood counters from this enchantment. If no counters were removed this way, put a flood counter on this enchantment and draw a card. Otherwise, add {C}{G}{U}.';
  const r = comp(txt, 'Bounty of the Luxa'); check('supported', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
  const t = base(); const e = mk(t, 0, 'battlefield', SC('Bounty of the Luxa', 'Enchantment'));
  const h0 = t.P(0).deck.hand.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: e.instanceId });
  check('first time: one flood counter and a card, no mana', e.counters?.flood === 1 && t.P(0).deck.hand.length === h0 + 1 && !/"[CGU]":[1-9]/.test(JSON.stringify(t.P(0).manaPool || {})), JSON.stringify([e.counters, t.P(0).manaPool]));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: e.instanceId });
  const pool = JSON.stringify(t.P(0).manaPool || t.P(0).mana || {});
  check('second time: counters gone, no card, {C}{G}{U} added', !e.counters?.flood && t.P(0).deck.hand.length === h0 + 1 && /C/.test(pool) && /G/.test(pool) && /U/.test(pool), pool);
}

section('Desculpting Blast: the Drone only when the bounced permanent was attacking');
{
  const txt = 'Return target nonland permanent to its owner\'s hand. If it was attacking, create a 1/1 colorless Drone artifact creature token with flying and "This token can block only creatures with flying."';
  const r = comp(txt, 'Desculpting Blast'); check('supported', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
  for (const attacking of [true, false]) {
    const t = base(); const a = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
    if (attacking) t.game.combatState = { attackers: [{ playerId: t.P(1).playerId, instanceId: a.instanceId, defenderId: t.P(0).playerId }], defenders: [t.P(0).playerId] };
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: a.instanceId });
    check(`${attacking ? 'attacking' : 'not attacking'}: returned to hand, ${attacking ? 'Drone made' : 'no Drone'}`, t.P(1).deck.hand.some(c => c.instanceId === a.instanceId) && bf(t, 0).filter(c => c.token).length === (attacking ? 1 : 0), `${bf(t, 0).filter(c => c.token).length}`);
  }
}

section('You Find a Cursed Idol: "Lift the Curse —" labels read like the others');
{
  const d = scryfallToDefinition(SC('You Find a Cursed Idol', 'Sorcery', 'Choose one —\n• Smash It — Destroy target artifact.\n• Lift the Curse — Destroy target enchantment.\n• Steal Its Eyes — Create a Treasure token and venture into the dungeon.'));
  const sup = analyzeDefinitionSupport({ ...d, definitionId: 'idol' });
  check('all three modes are supported', sup.spell?.supported && sup.spell.modal.compiledModes.length === 3, JSON.stringify(sup.spell?.reasons));
}

section('Galvanoth: look at the top card, cast it free only if it is an instant or sorcery');
{
  const r = comp('You may look at the top card of your library. You may cast it without paying its mana cost if it\'s an instant or sorcery spell.', 'Galvanoth');
  check('supported as a one-card look with a free cast of instants and sorceries', r.supported && !r.unsupported.length && r.effects.length === 1 && r.effects[0].kind === 'dig' && r.effects[0].picks[0].to === 'cast-free' && r.effects[0].picks[0].filter === 'instant or sorcery' && r.effects[0].rest.to === 'top', JSON.stringify(r));
  const t = base(); top(t, 0, [SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })]); const c = lib(t, 0)[0];
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, dig0: { groups: [[]], rest: [c.instanceId] } });
  check('not cast: still on top of the library', lib(t, 0)[0] === c);
}

section('Undercellar Sweep: tokens only when I or a player I attack has the initiative');
{
  const r = comp('If you or a player you\'re attacking has the initiative, you create two 1/1 white Soldier creature tokens that are tapped and attacking.', 'Undercellar Sweep');
  check('supported', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
  for (const [who, expect] of [[null, 0], ['me', 2], ['defender', 2], ['third', 0]]) {
    const t = newGame(['simic', 'simic', 'simic']); t.keepAll(); t.autoPass = false; const G = t.game;
    const a = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
    G.combatState = { attackers: [{ playerId: t.P(0).playerId, instanceId: a.instanceId, defenderId: t.P(1).playerId }], defenders: [t.P(1).playerId] };
    const holder = who === 'me' ? t.P(0) : who === 'defender' ? t.P(1) : who === 'third' ? t.P(2) : null;
    if (holder) holder.statuses = [...(holder.statuses || []), 'initiative'];
    applyEffects(G, t.P(0).playerId, r.effects, { sourceId: null });
    check(`initiative held by ${who || 'nobody'}: ${expect} tokens`, t.P(0).deck.battlefield.filter(c => c.token).length === expect, `${t.P(0).deck.battlefield.filter(c => c.token).length}`);
  }
}

section('Infested Thrinax: until end of turn, a nontoken creature of mine dying makes Saprolings equal to its power');
{
  const r = comp('Until end of turn, whenever a nontoken creature you control dies, create a number of 1/1 green Saproling creature tokens equal to that creature\'s power.', 'Infested Thrinax');
  check('supported', r.supported && !r.unsupported.length && r.effects[0].kind === 'b128C-watch', JSON.stringify(r.unsupported));
  const t = base(); const G = t.game;
  const big = mk(t, 0, 'battlefield', SC('Ogre', 'Creature — Ogre', '', { p: 3, t: 3 })), small = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), opp = mk(t, 1, 'battlefield', SC('Opp Ogre', 'Creature — Ogre', '', { p: 4, t: 4 }));
  applyEffects(G, t.P(0).playerId, r.effects, { sourceId: null, onEvent: e => queueTriggers(G, e) });
  moveCard(G, opp.instanceId, 'graveyard', { onEvent: e => queueTriggers(G, e) });
  check('an opponent creature dying does nothing', !(G.pendingTriggers || []).length);
  moveCard(G, big.instanceId, 'graveyard', { onEvent: e => queueTriggers(G, e) });
  for (const row of G.pendingTriggers.splice(0)) resolveTrigger(G, row, triggerBindings(G, row));
  check('power 3: three Saprolings', bf(t, 0).filter(c => c.token).length === 3, `${bf(t, 0).filter(c => c.token).length}`);
  moveCard(G, small.instanceId, 'graveyard', { onEvent: e => queueTriggers(G, e) });
  for (const row of G.pendingTriggers.splice(0)) resolveTrigger(G, row, triggerBindings(G, row));
  check('the watcher stays: power 2 adds two more', bf(t, 0).filter(c => c.token).length === 5, `${bf(t, 0).filter(c => c.token).length}`);
  const tok = bf(t, 0).find(c => c.token);
  moveCard(G, tok.instanceId, 'graveyard', { onEvent: e => queueTriggers(G, e) });
  check('a token dying does not trigger it', !(G.pendingTriggers || []).length);
}

section('Run for Your Life: haste, and blockable only by creatures with haste');
{
  const r = comp('One or two target creatures each gain haste until end of turn. They can\'t be blocked this turn except by creatures with haste.', 'Run for Your Life');
  check('supported', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
  const t = base(); const a = mk(t, 0, 'battlefield', SC('A', 'Creature — Bear', '', { p: 2, t: 2 })), b = mk(t, 0, 'battlefield', SC('B', 'Creature — Bear', '', { p: 2, t: 2 })), c = mk(t, 0, 'battlefield', SC('C', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, multi0: [a.instanceId, b.instanceId] });
  const rs = x => (x.temporaryEffects || []).some(e => e.kind === 'combat-restriction' && e.restriction === 'cant-be-blocked-except-haste');
  check('both targets are restricted, a third creature is not', rs(a) && rs(b) && !rs(c));
  check('both targets have haste', cardHasKeyword(a, definitionFor(t.game, a), 'haste', t.game) && cardHasKeyword(b, definitionFor(t.game, b), 'haste', t.game));
}

section('Spell Crumple: the countered spell and Spell Crumple go to the bottom of their owners\' libraries');
{
  const r = comp('Counter target spell. If that spell is countered this way, put it on the bottom of its owner\'s library instead of into that player\'s graveyard. Put Spell Crumple on the bottom of its owner\'s library.', 'Spell Crumple');
  check('supported', r.supported && !r.unsupported.length && r.effects[0].toBottom, JSON.stringify(r.unsupported));
  const t = base(); const G = t.game;
  const victim = mk(t, 1, 'hand', SC('Bolt', 'Instant', 'Deal 3 damage to any target.')); t.P(1).deck.hand.splice(t.P(1).deck.hand.indexOf(victim), 1);
  const crumple = mk(t, 0, 'hand', SC('Spell Crumple', 'Instant')); t.P(0).deck.hand.splice(t.P(0).deck.hand.indexOf(crumple), 1);
  G.stack = [{ id: 's-victim', kind: 'spell', card: victim, controllerId: t.P(1).playerId }, { id: 's-crumple', kind: 'spell', card: crumple, controllerId: t.P(0).playerId }];
  const gy1 = gy(t, 1).length;
  applyEffects(G, t.P(0).playerId, r.effects, { sourceId: crumple.instanceId, selfStackId: 's-crumple', stack0: 's-victim' });
  check('the countered spell is the last card of its owner\'s library, not in the graveyard', lib(t, 1)[lib(t, 1).length - 1] === victim && gy(t, 1).length === gy1, `${lib(t, 1).indexOf(victim)} of ${lib(t, 1).length}`);
  check('it is off the stack', !G.stack.some(x => x.id === 's-victim'));
}

section('Ennis, Debate Moderator: +1/+1 counter at end step only if a card was put into exile this turn');
{
  const r = comp('If one or more cards were put into exile this turn, put a +1/+1 counter on Ennis, Debate Moderator.', 'Ennis, Debate Moderator');
  check('supported', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
  const t = base(); const G = t.game; G.turnNumber = 5;
  const e = mk(t, 0, 'battlefield', SC('Ennis, Debate Moderator', 'Legendary Creature — Human Cleric', '', { p: 1, t: 3 })), other = mk(t, 1, 'graveyard', SC('Old Card', 'Sorcery'));
  applyEffects(G, t.P(0).playerId, r.effects, { sourceId: e.instanceId });
  check('nothing exiled yet: no counter', !e.counters?.['+1/+1']);
  moveCard(G, other.instanceId, 'exile', { onEvent: ev => queueTriggers(G, ev) });
  applyEffects(G, t.P(0).playerId, r.effects, { sourceId: e.instanceId });
  check('a card exiled this turn (from a graveyard): counter', e.counters?.['+1/+1'] === 1, JSON.stringify(e.counters));
  G.turnNumber = 6;
  applyEffects(G, t.P(0).playerId, r.effects, { sourceId: e.instanceId });
  check('next turn: no new counter', e.counters?.['+1/+1'] === 1, JSON.stringify(e.counters));
}

section('Azula, Ruthless Firebender: experience per player who discarded this turn; pump per experience counter');
{
  const r1 = comp('Then you get an experience counter for each player who discarded a card this turn.', 'Azula, Ruthless Firebender');
  const r2 = comp('Until end of turn, Azula gets +1/+1 for each experience counter you have and gains menace.', 'Azula, Ruthless Firebender');
  check('both supported', r1.supported && r2.supported && !r1.unsupported.length && !r2.unsupported.length, JSON.stringify([r1.unsupported, r2.unsupported]));
  const t = base(); const G = t.game; G.turnNumber = 7;
  const az = mk(t, 0, 'battlefield', SC('Azula, Ruthless Firebender', 'Legendary Creature — Human Noble', '', { p: 2, t: 2 }));
  const c0 = mk(t, 0, 'hand', SC('Spare', 'Instant')), c1 = mk(t, 1, 'hand', SC('Spare Two', 'Instant'));
  const xp = () => Number(t.P(0).counters?.experience || 0);
  applyEffects(G, t.P(0).playerId, r1.effects, { sourceId: az.instanceId });
  check('nobody discarded: no counter', xp() === 0, `${xp()}`);
  applyEffects(G, t.P(0).playerId, comp('Discard a card.').effects, { sourceId: az.instanceId, discardCards0: [c0.instanceId], onEvent: e => queueTriggers(G, e) });
  applyEffects(G, t.P(0).playerId, r1.effects, { sourceId: az.instanceId });
  check('one player discarded: one counter', xp() === 1, `${xp()}`);
  applyEffects(G, t.P(1).playerId, comp('Discard a card.').effects, { sourceId: null, discardCards0: [c1.instanceId], onEvent: e => queueTriggers(G, e) });
  applyEffects(G, t.P(0).playerId, r1.effects, { sourceId: az.instanceId });
  check('two players discarded: two more counters (three in all)', xp() === 3, `${xp()}`);
  const rt = comp('You may discard a card. Then you get an experience counter for each player who discarded a card this turn.', 'Azula, Ruthless Firebender');
  check('the whole trigger reads, asking for up to one card', rt.supported && !rt.unsupported.length && rt.requirements[0].max === 1 && rt.requirements[0].min === 0, JSON.stringify(rt.unsupported));
  { const t2 = base(); const G2 = t2.game; G2.turnNumber = 3; const h = mk(t2, 0, 'hand', SC('Spare', 'Instant'));
    applyEffects(G2, t2.P(0).playerId, rt.effects, { sourceId: null, discardUpTo0: [], onEvent: e => queueTriggers(G2, e) });
    check('discarding nothing: no counter', !t2.P(0).counters?.experience, JSON.stringify(t2.P(0).counters));
    applyEffects(G2, t2.P(0).playerId, rt.effects, { sourceId: null, discardUpTo0: [h.instanceId], onEvent: e => queueTriggers(G2, e) });
    check('discarding one: the card is gone and one counter', t2.P(0).counters?.experience === 1 && !t2.P(0).deck.hand.some(c => c.instanceId === h.instanceId), JSON.stringify(t2.P(0).counters)); }
  const p0 = effectivePower(az, definitionFor(G, az), G);
  applyEffects(G, t.P(0).playerId, r2.effects, { sourceId: az.instanceId });
  check('pumped by one per experience counter (+3/+3) and gains menace', effectivePower(az, definitionFor(G, az), G) === p0 + 3 && cardHasKeyword(az, definitionFor(G, az), 'menace', G), `${p0} -> ${effectivePower(az, definitionFor(G, az), G)}`);
}

section('Fight for the Throne: the fought creature dying makes me the monarch only with my commander');
{
  const txt = 'Put a +1/+1 counter on target creature you control. Then it fights target creature an opponent controls. When the creature an opponent controls dies this turn, if you control your commander, you become the monarch.';
  const r = comp(txt, 'Fight for the Throne'); check('supported', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
  for (const cmdr of [true, false]) {
    const t = base(); const G = t.game;
    const mine = mk(t, 0, 'battlefield', SC('Champion', 'Creature — Human', '', { p: 3, t: 3 })), foe = mk(t, 1, 'battlefield', SC('Foe', 'Creature — Bear', '', { p: 2, t: 2 }));
    if (cmdr) t.P(0).commanders = [{ cardId: mine.definitionId }];
    applyEffects(G, t.P(0).playerId, r.effects, { sourceId: null, target0: mine.instanceId, target0_p1: foe.instanceId, onEvent: e => queueTriggers(G, e) });
    for (const row of (G.pendingTriggers || []).splice(0)) resolveTrigger(G, row, triggerBindings(G, row));
    const dead = !bf(t, 1).some(c => c.instanceId === foe.instanceId);
    const mon = (t.P(0).statuses || []).some(x => /monarch/i.test(x));
    check(`the fought creature died${cmdr ? ', commander controlled: monarch' : ', no commander: not monarch'}`, dead && mon === cmdr, `dead ${dead} monarch ${mon}`);
  }
}

done();
