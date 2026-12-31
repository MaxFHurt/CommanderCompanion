// Phase 14 batch 95, agent B: single popular cards (effects-b205B.js). node tests/node/b390.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, preventDamage } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { evaluateLosses } from '../../src/engine/rules.js';
import { effectivePower } from '../../src/engine/combat.js';
import { damageStopped } from '../../src/engine/entry.js';
import { canTarget, candidatesFor } from '../../src/game/requirements.js';
import { applyEntersChoices } from '../../src/engine/transactions.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { rogueNinjutsuB205B, ninjutsuReturnOkB205B } from '../../src/engine/effects-b205B.js';
import { specialRows } from '../../src/game/legal.js';
import { parseActivatedAbilities } from '../../src/engine/rules.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.mv || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b390-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0; c.controllerId = t.P(i).playerId;
  return (t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c.instanceId) || c;
}
function base() {
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
const comp = (text, name) => compileEffectText(text, { sourceName: name });
const run = (t, r, bindings = {}, i = 0) => applyEffects(t.game, t.P(i).playerId, r.effects, { sourceId: null, ...bindings });
const bear = (t, i, n = 'Bear', p = '2', x = {}) => mk(t, i, 'battlefield', SC(n, 'Creature — Bear', '', { p, t: p, ...x }));
const top = (t, i, s) => { const lib = t.P(i).deck.remainingLibrary; const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); return c; };

section('New Way Forward: prevent, reflect, draw that many');
{
  const t = base(), foe = bear(t, 1, 'Ogre', '4');
  const r = comp('The next time a source of your choice would deal damage to you this turn, prevent that damage. When damage is prevented this way, New Way Forward deals that much damage to that source’s controller and you draw that many cards.', 'New Way Forward');
  check('supported', r.supported, JSON.stringify(r.unsupported));
  run(t, r, { source205B: foe.instanceId });
  const h0 = t.P(0).deck.hand.length, l0 = t.P(1).life, me = t.P(0).life;
  const left = preventDamage(t.game, t.P(0).playerId, 4, foe.instanceId);
  check('damage prevented', left === 0 && t.P(0).life === me);
  check('source controller takes it', t.P(1).life === l0 - 4, `${l0} -> ${t.P(1).life}`);
  check('you draw that many', t.P(0).deck.hand.length === h0 + 4, `${h0} -> ${t.P(0).deck.hand.length}`);
  check('only once', preventDamage(t.game, t.P(0).playerId, 4, foe.instanceId) === 4);
}

section('Stunning Reversal');
{
  const t = base();
  const r = comp('The next time you would lose the game this turn, instead draw seven cards and your life total becomes 1. Exile Stunning Reversal.', 'Stunning Reversal');
  check('supported', r.supported, JSON.stringify(r.unsupported));
  run(t, r);
  const h0 = t.P(0).deck.hand.length;
  t.P(0).life = -3; evaluateLosses(t.game);
  check('not out, life 1, seven cards', !t.P(0).eliminated && t.P(0).life === 1 && t.P(0).deck.hand.length === h0 + 7, `${t.P(0).life} ${t.P(0).deck.hand.length}`);
  t.P(0).life = 0; evaluateLosses(t.game);
  check('second loss is real', t.P(0).eliminated);
  const t2 = base(); run(t2, r); t2.game.turnNumber += 1; t2.P(0).life = 0; evaluateLosses(t2.game);
  check('not on a later turn', t2.P(0).eliminated);
}

section('Polukranos: damage, then the creatures hit back');
{
  const txt = 'it deals X damage divided as you choose among any number of target creatures your opponents control. Each of those creatures deals damage equal to its power to Polukranos.';
  const r = comp(txt, 'Polukranos, World Eater');
  check('supported', r.supported, JSON.stringify(r.unsupported));
  const t = base(), hydra = mk(t, 0, 'battlefield', SC('Polukranos, World Eater', 'Legendary Creature — Hydra', '', { p: '9', t: '9' }));
  const a = bear(t, 1, 'A', '3'), b = bear(t, 1, 'B', '2');
  run(t, r, { sourceId: hydra.instanceId, X: 4, multi0: [a.instanceId, b.instanceId], divide1: { [a.instanceId]: 2, [b.instanceId]: 2 } });
  check('the creatures took damage', Number(a.damage || a.damageMarked || 0) === 2 || !t.P(1).deck.battlefield.includes(a), JSON.stringify([a.damage, a.damageMarked]));
  const took = Number(hydra.damage ?? hydra.damageMarked ?? 0);
  check('Polukranos took 3 + 2', took === 5, String(took));
}

section('Wildgrowth Archaic: the next creature enters with counters');
{
  const r = comp('that creature enters with X additional +1/+1 counters on it, where X is the number of colors of mana spent to cast it.', 'Wildgrowth Archaic');
  check('supported', r.supported);
  const t = base(), c = mk(t, 0, 'hand', SC('Elf', 'Creature — Elf', '', { p: '1', t: '1' }));
  t.game.stack = [{ id: 's1', kind: 'spell', controllerId: t.P(0).playerId, card: c, colorsSpent: ['G', 'U'] }];
  run(t, r, { eventCard: c.instanceId });
  applyEntersChoices(t.game, c, null);
  check('two counters', c.counters?.['+1/+1'] === 2, JSON.stringify(c.counters));
  applyEntersChoices(t.game, c, null);
  check('only once', c.counters?.['+1/+1'] === 2);
}

section("Council's Deliberation: from the graveyard");
{
  const txt = 'if you control an Island, you may exile this card from your graveyard. If you do, draw a card.';
  const r = comp(txt, "Council's Deliberation");
  check('supported', r.supported && r.requirements[0].kind === 'yes-no', JSON.stringify(r));
  { const sp = comp('Draw a card.\nWhenever you scry, if you control an Island, you may exile this card from your graveyard. If you do, draw a card.', "Council's Deliberation"); check('the spell just draws one', sp.supported && sp.effects.length === 1 && sp.effects[0].kind === 'draw' && sp.effects[0].amount === 1, JSON.stringify(sp.effects)); }
  const t = base(), c = mk(t, 0, 'graveyard', SC("Council's Deliberation", 'Instant', 'Draw a card.\nWhenever you scry, if you control an Island, you may exile this card from your graveyard. If you do, draw a card.'));
  const h0 = t.P(0).deck.hand.length;
  run(t, r, { sourceId: c.instanceId, yes205B: 'yes' });
  check('no Island: nothing', t.P(0).deck.hand.length === h0 && t.P(0).deck.graveyard.includes(c));
  mk(t, 0, 'battlefield', SC('Island', 'Basic Land — Island'));
  run(t, r, { sourceId: c.instanceId, yes205B: 'no' });
  check('declined: nothing', t.P(0).deck.graveyard.includes(c));
  queueTriggers(t.game, { type: 'scry', playerId: t.P(0).playerId, controllerId: t.P(0).playerId, amount: 1 });
  check('scry triggers from the graveyard', (t.game.pendingTriggers || []).some(x => x.sourceId === c.instanceId), JSON.stringify((t.game.pendingTriggers || []).map(x => x.sourceId)));
  run(t, r, { sourceId: c.instanceId, yes205B: 'yes' });
  check('exiled and drew', !t.P(0).deck.graveyard.includes(c) && t.P(0).deck.hand.length === h0 + 1);
}

section('Ixidor');
{
  const r = comp('Turn target face-down creature face up.', 'Ixidor, Reality Sculptor');
  check('supported', r.supported && r.requirements[0].scope === 'target face-down creature');
  const t = base(), real = mk(t, 0, 'battlefield', SC('Big', 'Creature — Beast', '', { p: '6', t: '6' }));
  const down = mk(t, 1, 'battlefield', SC('Morph', 'Creature', '', { p: '2', t: '2' }));
  down.realDefinitionId = real.definitionId;
  check('face-down is 2/2 without Ixidor', effectivePower(down, t.game.cardDefinitions[down.definitionId], t.game) === 2);
  mk(t, 0, 'battlefield', SC('Ixidor, Reality Sculptor', 'Legendary Creature — Human Wizard', 'Face-down creatures get +1/+1.\n{2}{U}: Turn target face-down creature face up.', { p: '3', t: '4' }));
  check('+1/+1 while face down, any controller', effectivePower(down, t.game.cardDefinitions[down.definitionId], t.game) === 3);
  check('face-up creature unchanged', effectivePower(real, t.game.cardDefinitions[real.definitionId], t.game) === 6);
  run(t, r, { target0: down.instanceId });
  check('turned up', !down.realDefinitionId && down.definitionId === real.definitionId && effectivePower(down, t.game.cardDefinitions[down.definitionId], t.game) === 6);
}

section('Kitt Kanto');
{
  const r = comp('you may tap two untapped creatures you control. When you do, target creature that player controls gets +2/+2 and gains trample until end of turn. Goad that creature.', 'Kitt Kanto, Mayhem Diva');
  check('supported', r.supported, JSON.stringify(r.unsupported));
  const t = base(), a = bear(t, 0), b = bear(t, 0), c = bear(t, 1);
  run(t, r, { target0: c.instanceId, tap205B: [] });
  check('declined: nothing', effectivePower(c, t.game.cardDefinitions[c.definitionId], t.game) === 2);
  run(t, r, { target0: c.instanceId, tap205B: [a.instanceId, b.instanceId] });
  check('tapped both, pumped, goaded', a.tapped && b.tapped && effectivePower(c, t.game.cardDefinitions[c.definitionId], t.game) === 4 && JSON.stringify(c).includes('goad'));
}

section('Gate to the Aether');
{
  const r = comp("that player reveals the top card of their library. If it's an artifact, creature, enchantment, or land card, the player may put it onto the battlefield.", 'Gate to the Aether');
  check('supported', r.supported);
  const t = base(), c = top(t, 1, SC('Rock', 'Artifact'));
  run(t, r, { eventPlayer: t.P(1).playerId, gate205B: null });
  check('declined: stays', t.P(1).deck.remainingLibrary[0] === c);
  run(t, r, { eventPlayer: t.P(1).playerId, gate205B: c.instanceId });
  check('put onto their battlefield', t.P(1).deck.battlefield.some(x => x.instanceId === c.instanceId && x.controllerId === t.P(1).playerId));
  const ins = top(t, 1, SC('Bolt', 'Instant'));
  run(t, r, { eventPlayer: t.P(1).playerId, gate205B: ins.instanceId });
  check('an instant never', t.P(1).deck.remainingLibrary[0] === ins || !t.P(1).deck.battlefield.some(x => x.instanceId === ins.instanceId));
}

section('Hymn of the Faller');
{
  const r = comp('Surveil 1, then you draw a card and lose 1 life. Void — If a nonland permanent left the battlefield this turn or a spell was warped this turn, draw another card.', 'Hymn of the Faller');
  check('supported', r.supported, JSON.stringify(r.unsupported));
  const t = base(), h0 = t.P(0).deck.hand.length, l0 = t.P(0).life;
  run(t, r, { surveil0: [] });
  check('one card, one life', t.P(0).deck.hand.length === h0 + 1 && t.P(0).life === l0 - 1, `${t.P(0).deck.hand.length - h0} ${l0 - t.P(0).life}`);
}

section('Tamiyo');
{
  const row = 'Whenever one or more creatures deal combat damage to you while you\'re the monarch, tap those creatures and put a stun counter on each of them.';
  const t = base(), tam = mk(t, 0, 'battlefield', SC('Tamiyo, Upriser Crowned', 'Legendary Creature — Moonfolk Warrior', row, { p: '3', t: '4' }));
  const a = bear(t, 1), b = bear(t, 1);
  const hit = c => queueTriggers(t.game, { type: 'combat-damage-player', sourceId: c.instanceId, definitionId: c.definitionId, controllerId: t.P(1).playerId, playerId: t.P(0).playerId, amount: 2 });
  hit(a);
  check('not the monarch: no trigger', !(t.game.pendingTriggers || []).some(x => x.sourceId === tam.instanceId));
  t.P(0).statuses = ['Monarch'];
  hit(a); hit(b);
  const mine = (t.game.pendingTriggers || []).filter(x => x.sourceId === tam.instanceId);
  check('one trigger with both creatures', mine.length === 1 && mine[0].event.cardIds?.length === 2, JSON.stringify(mine.map(x => x.event)));
  const r = comp('tap those creatures and put a stun counter on each of them.', 'Tamiyo, Upriser Crowned');
  check('supported', r.supported, JSON.stringify(r.unsupported));
  run(t, r, { eventCardIds: [a.instanceId, b.instanceId] });
  check('both tapped and stunned', a.tapped && b.tapped && a.counters.stun === 1 && b.counters.stun === 1);
}

section('True-Name Nemesis');
{
  const t = base(), n = mk(t, 0, 'battlefield', SC('True-Name Nemesis', 'Creature — Merfolk Rogue', 'As this creature enters, choose a player.\nThis creature has protection from the chosen player.', { p: '3', t: '1' }));
  n.chosenPlayerId = t.P(1).playerId;
  const foe = bear(t, 1), mine = bear(t, 0);
  check('damage from their creature prevented', damageStopped(t.game, n.instanceId, foe.instanceId));
  check('damage from your creature not', !damageStopped(t.game, n.instanceId, mine.instanceId));
  check('they cannot target it', !canTarget(t.game, n, t.P(1), foe));
  check('you can', canTarget(t.game, n, t.P(0), mine));
  n.chosenPlayerId = null;
  check('no chosen player: normal', !damageStopped(t.game, n.instanceId, foe.instanceId) && canTarget(t.game, n, t.P(1), foe));
}

section('Zareth San');
{
  const text = 'Flash\n{2}{U}{B}, Return an unblocked attacking Rogue you control to its owner\'s hand: Put this card from your hand onto the battlefield tapped and attacking.\nWhenever Zareth San deals combat damage to a player, you may put target permanent card from that player\'s graveyard onto the battlefield under your control.';
  const t = base(), z = mk(t, 0, 'hand', SC('Zareth San, the Trickster', 'Legendary Creature — Merfolk Rogue', text, { p: '4', t: '4' }));
  const rogue = mk(t, 0, 'battlefield', SC('Thief', 'Creature — Human Rogue', '', { p: '1', t: '1' })), other = bear(t, 0);
  const def = t.game.cardDefinitions[z.definitionId];
  check('cost read', rogueNinjutsuB205B(def.oracleText) === '{2}{U}{B}');
  check('only a Rogue may be returned', ninjutsuReturnOkB205B(t.game, def, rogue) && !ninjutsuReturnOkB205B(t.game, def, other));
  t.game.phase = 'declare-blockers'; t.game.activePlayerId = t.P(0).playerId; t.game.flow.blocks = null;
  const offered = () => specialRows(t.game, t.P(0), z, { running: true }).some(r => r.ability.special === 'ninjutsu' && !/unblocked/.test(JSON.stringify(r.reasons || r)));
  t.game.combatState = { attackers: [{ instanceId: other.instanceId, playerId: t.P(0).playerId, defenderId: t.P(1).playerId }], blocks: {} };
  check('a bear attacking: not offered', !offered(), JSON.stringify(specialRows(t.game, t.P(0), z, { running: true })));
  t.game.combatState.attackers[0].instanceId = rogue.instanceId;
  check('a Rogue attacking: offered', offered());
  check('no battlefield activation', parseActivatedAbilities(def).length === 0);
  const r = comp('you may put target permanent card from that player\'s graveyard onto the battlefield under your control.', 'Zareth San, the Trickster');
  check('supported', r.supported, JSON.stringify(r.unsupported));
  t.game.combatState.attackers[0] = { instanceId: z.instanceId, playerId: t.P(0).playerId, defenderId: t.P(1).playerId };
  { const art = mk(t, 1, 'graveyard', SC('Orb', 'Artifact')), own = mk(t, 0, 'graveyard', SC('Orb2', 'Artifact')), ins = mk(t, 1, 'graveyard', SC('Zap', 'Instant'));
    const ids = candidatesFor(t.game, r.requirements[0], t.P(0), z).map(x => x.id);
    check('offers only permanent cards in the damaged player\'s graveyard', ids.includes(art.instanceId) && !ids.includes(own.instanceId) && !ids.includes(ins.instanceId), JSON.stringify(ids)); }
  const theirs = mk(t, 1, 'graveyard', SC('Rock', 'Artifact')), mineGy = mk(t, 0, 'graveyard', SC('Rock2', 'Artifact'));
  run(t, r, { target0: mineGy.instanceId, yes205B: 'yes', eventPlayer: t.P(1).playerId });
  check('not from another graveyard', t.P(0).deck.graveyard.includes(mineGy));
  run(t, r, { target0: theirs.instanceId, yes205B: 'no', eventPlayer: t.P(1).playerId });
  check('declined', t.P(1).deck.graveyard.includes(theirs));
  run(t, r, { target0: theirs.instanceId, yes205B: 'yes', eventPlayer: t.P(1).playerId });
  check('taken under your control', t.P(0).deck.battlefield.some(x => x.instanceId === theirs.instanceId) || t.P(1).deck.battlefield.some(x => x.instanceId === theirs.instanceId && x.controllerId === t.P(0).playerId));
}

section('audit: whole cards');
for (const [name, type, text] of [
  ['True-Name Nemesis', 'Creature — Merfolk Rogue', 'As this creature enters, choose a player.\nThis creature has protection from the chosen player.'],
  ['Lutri, the Spellchaser', 'Legendary Creature — Elemental Otter', 'Companion — Each nonland card in your starting deck has a different name.\nFlash\nWhen Lutri enters, if you cast it, copy target instant or sorcery spell you control. You may choose new targets for the copy.'],
]) {
  const r = analyzeDefinitionSupport(scryfallToDefinition(SC(name, type, text)));
  check(`${name} automatic`, r.fullyAutomated, JSON.stringify(r.unsupported));
}
done();
