// Phase 15 batch 43 (agent A): Stiltzkin, Skyfisher Spider, Alesha, Hunter's Bow, Theoretical Duplication, Lost in the Maze,
// Bane's Contingency, Drowner of Truth.   node tests/node/b230.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(43);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, definitionFor } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b230-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone); c.definitionId = id; c.enteredTurn = 0; c.controllerSinceTurn = 0; c.controlSinceTurn = 0;
  return (t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c.instanceId) || c;
}
function stock(t, i, list) {   // the top of player i's library becomes exactly these cards
  const lib = t.P(i).deck.remainingLibrary, out = [];
  list.forEach((scry, k) => { const d = scryfallToDefinition(scry), id = `b230-def-${++uid}`; t.game.cardDefinitions[id] = { ...d, definitionId: id }; const c = lib[k]; c.definitionId = id; out.push(c); });
  return out;
}
function base() {
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
const PID = (t, i = 0) => t.P(i).playerId;
const inZone = (t, i, z, c) => t.P(i).deck[z].some(x => x.instanceId === c.instanceId);
const hand = (t, i = 0) => t.P(i).deck.hand.length;

section('Stiltzkin: the opponent gets the permanent, and only then do you draw');
{
  const text = 'Target opponent gains control of another target permanent you control. If they do, you draw a card.';
  const r = comp(text, 'Stiltzkin, Moogle Merchant');
  check('reads', r.supported && r.effects.length === 3 && r.requirements.length === 2, JSON.stringify(r));
  const t = base(); const src = mk(t, 0, 'battlefield', SC('Stiltzkin', 'Legendary Creature — Moogle')), rock = mk(t, 0, 'battlefield', SC('Rock', 'Artifact'));
  const h0 = hand(t);
  applyEffects(t.game, PID(t), r.effects, { sourceId: src.instanceId, player0: PID(t, 1), target0: rock.instanceId });
  check('the opponent now controls the permanent', (rock.controllerId || '') === PID(t, 1) || inZone(t, 1, 'battlefield', rock), String(rock.controllerId));
  check('and I drew a card', hand(t) === h0 + 1, `${h0} -> ${hand(t)}`);
  // the target left the battlefield before resolving: nothing changes hands, no draw
  const t2 = base(); const src2 = mk(t2, 0, 'battlefield', SC('Stiltzkin', 'Legendary Creature — Moogle')), gone = mk(t2, 0, 'graveyard', SC('Rock', 'Artifact'));
  const h2 = hand(t2);
  try { applyEffects(t2.game, PID(t2), r.effects, { sourceId: src2.instanceId, player0: PID(t2, 1), target0: gone.instanceId }); } catch (e) { /* illegal target */ }
  check('no change of control, no draw', hand(t2) === h2 && !inZone(t2, 1, 'battlefield', gone), `${h2} -> ${hand(t2)}`);
}

section('Skyfisher Spider: gain life, then exile itself only if the life was taken');
{
  const text = 'You may gain 1 life for each creature card in your graveyard. If you do, exile this card from your graveyard.';
  const r = comp(text, 'Skyfisher Spider');
  check('reads', r.supported && r.effects.some(e => e.kind === 'b153A-exile-self-from-graveyard'), JSON.stringify(r));
  const yes = r.requirements.find(q => q.kind === 'yes-no');
  for (const choose of [true, false]) {
    const t = base(); const sp = mk(t, 0, 'graveyard', SC('Skyfisher Spider', 'Creature — Spider', '', { p: 2, t: 3 }));
    mk(t, 0, 'graveyard', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
    const life0 = t.P(0).life;
    applyEffects(t.game, PID(t), r.effects, { sourceId: sp.instanceId, [yes.bind]: choose });
    check(`${choose ? 'yes' : 'no'}: life ${choose ? '+2 (the Spider counts itself)' : 'unchanged'}`, t.P(0).life === life0 + (choose ? 2 : 0), `${life0} -> ${t.P(0).life}`);
    check(`${choose ? 'yes: the Spider is exiled' : 'no: the Spider stays in the graveyard'}`, choose ? (t.P(0).deck.exile || []).some(c => c.instanceId === sp.instanceId) && !inZone(t, 0, 'graveyard', sp) : inZone(t, 0, 'graveyard', sp));
  }
}

section('Alesha: pay, then a small creature returns tapped and attacking');
{
  const r = comp("You may pay {W/B}{W/B}. If you do, return target creature card with power 2 or less from your graveyard to the battlefield tapped and attacking.", 'Alesha, Who Smiles at Death');
  check('reads', r.supported && r.effects[0].kind === 'may-pay' && r.effects[0].cost === '{W/B}{W/B}' && r.effects[1].tapped === true, JSON.stringify(r.effects));
  check('"power 3 or less" is not the same reading', JSON.stringify(comp("You may pay {W/B}{W/B}. If you do, return target creature card with power 3 or less from your graveyard to the battlefield tapped and attacking.").requirements) !== JSON.stringify(r.requirements));
  const t = base(); const alesha = mk(t, 0, 'battlefield', SC('Alesha', 'Legendary Creature — Human Warrior', '', { p: 3, t: 2 })), bear = mk(t, 0, 'graveyard', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  t.game.phase = 'combat'; t.game.combatState = { attackers: [{ playerId: PID(t), instanceId: alesha.instanceId, defenderId: PID(t, 1) }], blockers: [], defenders: [PID(t, 1)] };
  const bind = r.requirements[0].bind;
  applyEffects(t.game, PID(t), r.effects, { sourceId: alesha.instanceId, mayPaid: true, [bind]: bear.instanceId });
  check('the creature is on the battlefield tapped', inZone(t, 0, 'battlefield', bear) && bear.tapped === true);
  check('and attacking the same player', t.game.combatState.attackers.some(a => a.instanceId === bear.instanceId && a.defenderId === PID(t, 1)) && bear.attacking === PID(t, 1), JSON.stringify(t.game.combatState));
  const t2 = base(); const al2 = mk(t2, 0, 'battlefield', SC('Alesha', 'Legendary Creature — Human Warrior', '', { p: 3, t: 2 })), b2 = mk(t2, 0, 'graveyard', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t2.game, PID(t2), r.effects, { sourceId: al2.instanceId, mayPaid: false, [bind]: b2.instanceId });
  check('not paid: it stays in the graveyard', inZone(t2, 0, 'graveyard', b2));
}

section("Hunter's Bow: attach, then the creature deals damage equal to its power");
{
  const r = comp("Attach it to target creature you control. That creature deals damage equal to its power to up to one target creature you don't control.", "Hunter's Bow");
  check('reads with the attach target as the damage source', r.supported && r.effects.length === 3 && r.effects[2].sourceBind === r.effects[0].creatureBind && r.requirements.length === 2 && r.requirements[1].optional === true, JSON.stringify(r));
  const t = base(); const bow = mk(t, 0, 'battlefield', SC("Hunter's Bow", 'Artifact — Equipment')), mine = mk(t, 0, 'battlefield', SC('Bruiser', 'Creature — Ogre', '', { p: 4, t: 4 })), foe = mk(t, 1, 'battlefield', SC('Foe', 'Creature — Bear', '', { p: 2, t: 6 }));
  applyEffects(t.game, PID(t), r.effects, { sourceId: bow.instanceId, target0: mine.instanceId, target1: foe.instanceId });
  check('attached to my creature', bow.attachedTo === mine.instanceId, String(bow.attachedTo));
  check('4 damage to the foe, none to mine', Number(foe.damageMarked || 0) === 4 && Number(mine.damageMarked || 0) === 0, `${foe.damageMarked} / ${mine.damageMarked}`);
  const t2 = base(); const bow2 = mk(t2, 0, 'battlefield', SC("Hunter's Bow", 'Artifact — Equipment')), mine2 = mk(t2, 0, 'battlefield', SC('Bruiser', 'Creature — Ogre', '', { p: 4, t: 4 }));
  applyEffects(t2.game, PID(t2), r.effects, { sourceId: bow2.instanceId, target0: mine2.instanceId });
  check('no second target: attach only, no damage', bow2.attachedTo === mine2.instanceId && Number(mine2.damageMarked || 0) === 0);
}

section('Theoretical Duplication: copies of nontoken creatures opponents put onto the battlefield this turn');
{
  const r = comp("Whenever a nontoken creature an opponent controls enters this turn, create a token that's a copy of that creature.", 'Theoretical Duplication');
  check('reads', r.supported && r.effects.length === 1 && r.effects[0].kind === 'b128C-watch', JSON.stringify(r));
  const t = base(); const spell = mk(t, 0, 'graveyard', SC('Theoretical Duplication', 'Instant'));
  applyEffects(t.game, PID(t), r.effects, { sourceId: spell.instanceId });
  const enter = (i, c, token = false) => queueTriggers(t.game, { type: 'enters-battlefield', sourceId: c.instanceId, definitionId: c.definitionId, controllerId: PID(t, i), ownerId: PID(t, i), typeLine: definitionFor(t.game, c)?.typeLine || '', ...(token ? { token: true } : {}) });
  const drain = () => { const out = []; for (const row of [...(t.game.pendingTriggers || [])]) { if (!/delayed effect/.test(row.abilityText || '')) continue; applyEffects(t.game, row.controllerId, row.compiled.effects, { ...triggerBindings(t.game, row), sourceId: row.sourceId }); out.push(row); } t.game.pendingTriggers = (t.game.pendingTriggers || []).filter(x => !/delayed effect/.test(x.abilityText || '')); return out; };
  const mine0 = t.P(0).deck.battlefield.length;
  const ogre = mk(t, 1, 'battlefield', SC('Ogre', 'Creature — Ogre', '', { p: 3, t: 3 }));
  enter(1, ogre); drain();
  const copies = t.P(0).deck.battlefield.filter(c => c.token && definitionFor(t.game, c)?.name === 'Ogre');
  check("an opponent's creature entering gives me a token copy", copies.length === 1 && t.P(0).deck.battlefield.length === mine0 + 1, `${copies.length}`);
  const myBear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })); const n1 = t.P(0).deck.battlefield.length;
  enter(0, myBear); drain();
  check('my own creature entering gives nothing', t.P(0).deck.battlefield.length === n1);
  const tok = mk(t, 1, 'battlefield', SC('Goblin', 'Token Creature — Goblin', '', { p: 1, t: 1 }));
  enter(1, tok, true); drain();
  check('an opponent\'s token entering gives nothing', t.P(0).deck.battlefield.length === n1);
  const land = mk(t, 1, 'battlefield', SC('Wastes', 'Land')); enter(1, land); drain();
  check('a land entering gives nothing', t.P(0).deck.battlefield.length === n1);
}

section('Lost in the Maze: tap X creatures; stun counters only on the ones I do not control');
{
  const r = comp('Tap X target creatures. Put a stun counter on each of those creatures you don\'t control.', 'Lost in the Maze');
  check('reads', r.supported && r.effects[1].kind === 'b153A-stun-not-mine', JSON.stringify(r.effects));
  const t = base(); const mine = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Bear', '', { p: 2, t: 2 })), foe = mk(t, 1, 'battlefield', SC('Foe', 'Creature — Bear', '', { p: 2, t: 2 })), other = mk(t, 1, 'battlefield', SC('Other', 'Creature — Bear', '', { p: 2, t: 2 }));
  const multi = r.requirements.find(q => q.kind === 'multi-target');
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, X: 2, [multi.bind]: [mine.instanceId, foe.instanceId] });
  check('both tapped', mine.tapped === true && foe.tapped === true);
  check('stun on the opponent\'s creature only', Number(foe.counters?.stun || 0) === 1 && !mine.counters?.stun && !other.counters?.stun, JSON.stringify([foe.counters, mine.counters, other.counters]));
}

section("Bane's Contingency: scry 2 and draw only when the spell targeted my commander");
{
  const r = comp("Counter target spell. If that spell targets a commander you control, instead counter that spell, scry 2, then draw a card.", "Bane's Contingency");
  check('reads', r.supported && r.effects.length === 5, JSON.stringify(r.effects));
  const stackBind = r.requirements.find(q => q.kind === 'stack-target').bind;
  const scryReq = r.requirements.find(q => q.kind === 'scry');
  for (const hitsCommander of [true, false]) {
    const t = base();
    const me = t.P(0);
    const cmd = mk(t, 0, 'battlefield', SC('Commander', 'Legendary Creature — Human', '', { p: 2, t: 2 }));
    me.commanders = [{ cardId: hitsCommander ? cmd.definitionId : 'something-else' }];
    const bolt = mk(t, 1, 'hand', SC('Bolt', 'Instant', 'Bolt deals 3 damage to any target.'));
    t.game.stack.push({ id: 'st1', kind: 'spell', controllerId: PID(t, 1), ownerId: PID(t, 1), card: bolt, effects: [], effectBindings: { target0: cmd.instanceId } });
    const h0 = hand(t);
    applyEffects(t.game, PID(t), r.effects, { sourceId: null, [stackBind]: 'st1', [scryReq.bind]: { top: me.deck.remainingLibrary.slice(0, 2).map(c => c.instanceId), bottom: [] } });
    check(`${hitsCommander ? 'targets my commander' : 'targets another card'}: the spell is countered`, !t.game.stack.some(x => x.id === 'st1'));
    check(`${hitsCommander ? 'targeting my commander: I draw' : 'not my commander: no draw'}`, hand(t) === h0 + (hitsCommander ? 1 : 0), `${h0} -> ${hand(t)}`);
  }
}

section('Drowner of Truth: Eldrazi Spawn tokens only if {C} was spent');
{
  const r = comp('If {C} was spent to cast it, create two 0/1 colorless Eldrazi Spawn creature tokens with "Sacrifice this token: Add {C}."', 'Drowner of Truth');
  check('reads', r.supported && r.effects[0].test === 'b153A-colorless-spent', JSON.stringify(r.effects));
  for (const spent of [true, false]) {
    const t = base(); const d = mk(t, 0, 'hand', SC('Drowner of Truth', 'Creature — Eldrazi'));
    t.game.stack.push({ id: 'st2', kind: 'spell', controllerId: PID(t), ownerId: PID(t), card: d, effects: [], effectBindings: {}, b153AcSpent: spent });
    const n0 = t.P(0).deck.battlefield.length;
    applyEffects(t.game, PID(t), r.effects, { sourceId: d.instanceId });
    check(`${spent ? 'colorless spent: two Spawn' : 'no colorless: none'}`, t.P(0).deck.battlefield.length === n0 + (spent ? 2 : 0), `${n0} -> ${t.P(0).deck.battlefield.length}`);
  }
}

section("Dream-Thief's Bandana / Blightwing Bandit / Klaw / Gonti: exile the top card of that player's library face down, play it with any mana");
{
  const wordings = [
    "Look at the top card of their library, then exile it face down. For as long as it remains exiled, you may play it, and mana of any type can be spent to cast that spell.",
    "Look at the top card of that player's library, then exile it face down. You may play that card for as long as it remains exiled, and mana of any type can be spent to cast it.",
    "Look at the top card of that player's library, then exile it face down. You may play it for as long as it remains exiled. Mana of any type can be spent to cast a spell this way.",
  ];
  for (const w of wordings) {
    const r = comp(w, 'Test');
    check(`reads: ${w.slice(0, 60)}…`, r.supported && r.effects.length === 3 && r.effects[0].kind === 'b153A-bind-lib' && r.effects[1].kind === 'impulse' && r.effects[2].anyMana === true, JSON.stringify(r.effects));
  }
  const r = comp(wordings[0], 'Dream-Thief\'s Bandana');
  // combat damage to player 1: their top card is exiled and I may play it with any mana
  const t = base(); const bandana = mk(t, 0, 'battlefield', SC("Dream-Thief's Bandana", 'Artifact — Equipment'));
  const topCard = mk(t, 1, 'library', SC('Top Spell', 'Sorcery')); t.P(1).deck.remainingLibrary.splice(t.P(1).deck.remainingLibrary.indexOf(topCard), 1); t.P(1).deck.remainingLibrary.unshift(topCard);
  const mine0 = t.P(0).deck.remainingLibrary.length, theirs0 = t.P(1).deck.remainingLibrary.length;
  applyEffects(t.game, PID(t), r.effects, { sourceId: bandana.instanceId, eventPlayer: PID(t, 1) });
  const ex = [...t.P(0).deck.exile, ...t.P(1).deck.exile].find(c => c.instanceId === topCard.instanceId);
  check("the damaged player's top card left their library", t.P(1).deck.remainingLibrary.length === theirs0 - 1 && t.P(0).deck.remainingLibrary.length === mine0);
  check('it is exiled with my permission, any mana', !!ex && ex.playElseOnly !== true && ex.playPermission?.playerId === PID(t) && ex.playPermission.anyMana === true && ex.playPermission.until === 'forever', JSON.stringify(ex?.playPermission));
  // Blightwing Bandit: the trigger's player is me; the opponent whose turn it is gives the card
  const t2 = base(); const bandit = mk(t2, 0, 'battlefield', SC('Blightwing Bandit', 'Creature — Faerie Rogue'));
  t2.game.activePlayerId = PID(t2, 1);
  const top2 = mk(t2, 1, 'library', SC('Top Land', 'Land')); t2.P(1).deck.remainingLibrary.splice(t2.P(1).deck.remainingLibrary.indexOf(top2), 1); t2.P(1).deck.remainingLibrary.unshift(top2);
  applyEffects(t2.game, PID(t2), comp(wordings[1], 'Blightwing Bandit').effects, { sourceId: bandit.instanceId, eventPlayer: PID(t2) });
  check("Bandit: the active opponent's top card is exiled with my permission", [...t2.P(0).deck.exile, ...t2.P(1).deck.exile].some(c => c.instanceId === top2.instanceId && c.playPermission?.playerId === PID(t2)));
  // never my own library
  const t3 = base(); t3.game.activePlayerId = PID(t3, 0);
  const my3 = t3.P(0).deck.remainingLibrary.length;
  applyEffects(t3.game, PID(t3), comp(wordings[1], 'Blightwing Bandit').effects, { sourceId: null, eventPlayer: PID(t3) });
  check('with no opponent in the picture my library is untouched', t3.P(0).deck.remainingLibrary.length === my3);
}

section('Sméagol: reveal until a land, I get it tapped, the rest go to their graveyard');
{
  const r = comp('Target opponent reveals cards from the top of their library until they reveal a land card. Put that card onto the battlefield tapped under your control and the rest into their graveyard.', 'Sméagol, Helpful Guide');
  check('reads with a target opponent', r.supported && r.requirements[0].kind === 'player' && r.requirements[0].scope === 'opponent', JSON.stringify(r));
  const t = base();
  const cards = stock(t, 1, [SC('Bear A', 'Creature — Bear', '', { p: 2, t: 2 }), SC('Bear B', 'Creature — Bear', '', { p: 2, t: 2 }), SC('Wastes', 'Land'), SC('Later', 'Sorcery')]);
  t.P(1).deck.remainingLibrary.splice(4);
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, player0: PID(t, 1) });
  const land = t.P(1).deck.battlefield.find(c => c.instanceId === cards[2].instanceId) || t.P(0).deck.battlefield.find(c => c.instanceId === cards[2].instanceId);
  check('the land is on the battlefield, tapped, under my control', !!land && land.tapped === true && land.controllerId === PID(t), JSON.stringify([land?.tapped, land?.controllerId]));
  check('the two cards before it are in their graveyard', t.P(1).deck.graveyard.filter(c => cards.slice(0, 2).some(x => x.instanceId === c.instanceId)).length === 2);
  check('the card after it stays on top of their library', t.P(1).deck.remainingLibrary[0]?.instanceId === cards[3].instanceId && t.P(1).deck.remainingLibrary.length === 1);
  const t2 = base(); const cs = stock(t2, 1, [SC('X1', 'Sorcery'), SC('X2', 'Instant')]); t2.P(1).deck.remainingLibrary.splice(2);
  applyEffects(t2.game, PID(t2), r.effects, { sourceId: null, player0: PID(t2, 1) });
  check('no land: everything goes to their graveyard, nothing to me', t2.P(1).deck.remainingLibrary.length === 0 && t2.P(1).deck.graveyard.length >= 2 && t2.P(0).deck.battlefield.every(c => !cs.some(x => x.instanceId === c.instanceId)));
}

section('Red Death: "You add {R}." closes the ability');
{
  const r = comp("Goad target creature an opponent controls. That player draws a card. You add {R}.", 'Red Death, Shipwrecker');
  check('reads: goad, their draw, my mana', r.supported && r.effects.map(e => e.kind).join() === 'remember-controller,goad,draw,add-mana' && r.effects[2].forPlayerBind === 'controllerOftarget0', JSON.stringify(r.effects));
  const t = base(); const rd = mk(t, 0, 'battlefield', SC('Red Death', 'Legendary Creature — Crab Mutant')), foe = mk(t, 1, 'battlefield', SC('Foe', 'Creature — Bear', '', { p: 2, t: 2 }));
  const h0 = hand(t, 0), h1 = hand(t, 1), r0 = Number(t.P(0).mana?.total?.R || 0);
  applyEffects(t.game, PID(t), r.effects, { sourceId: rd.instanceId, target0: foe.instanceId });
  check('the opponent drew, I did not', hand(t, 1) === h1 + 1 && hand(t, 0) === h0, `${h0}/${h1} -> ${hand(t, 0)}/${hand(t, 1)}`);
  check('I have {R}', Number(t.P(0).mana?.total?.R || 0) === r0 + 1 || Number(t.P(0).mana?.floating?.R || 0) >= 1, JSON.stringify(t.P(0).mana));
}

section('The Ring Goes South: reveal until X lands, X = legendary creatures I control');
{
  const r = comp('The Ring tempts you. Then reveal cards from the top of your library until you reveal X land cards, where X is the number of legendary creatures you control. Put those land cards onto the battlefield tapped and the rest on the bottom of your library in a random order.', 'The Ring Goes South');
  check('reads', r.supported && r.effects.length === 2 && r.effects[1].kind === 'b153A-reveal-x-legendary', JSON.stringify(r.effects));
  const t = base();
  mk(t, 0, 'battlefield', SC('Legend A', 'Legendary Creature — Elf', '', { p: 2, t: 2 })); mk(t, 0, 'battlefield', SC('Legend B', 'Legendary Creature — Elf', '', { p: 2, t: 2 })); mk(t, 0, 'battlefield', SC('Plain', 'Creature — Elf', '', { p: 2, t: 2 }));
  const cards = stock(t, 0, [SC('S1', 'Sorcery'), SC('L1', 'Land'), SC('S2', 'Sorcery'), SC('L2', 'Land'), SC('L3', 'Land')]);
  const bf0 = t.P(0).deck.battlefield.length;
  const ringBind = r.requirements.map(q => q.bind);
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, ...Object.fromEntries(ringBind.map(b => [b, null])) });
  const lands = t.P(0).deck.battlefield.filter(c => [cards[1], cards[3], cards[4]].some(x => x.instanceId === c.instanceId));
  check('two legendary creatures: the first two lands arrive tapped', lands.length === 2 && lands.every(c => c.tapped) && lands.some(c => c.instanceId === cards[1].instanceId) && lands.some(c => c.instanceId === cards[3].instanceId), `${lands.length} / ${t.P(0).deck.battlefield.length - bf0}`);
  const lib = t.P(0).deck.remainingLibrary;
  check('the third land was not reached; the sorceries went to the bottom', lib[0]?.instanceId === cards[4].instanceId && lib.slice(-2).every(c => [cards[0], cards[2]].some(x => x.instanceId === c.instanceId)), lib.slice(0, 1).map(c => c.instanceId).join());
  const t2 = base(); const c2 = stock(t2, 0, [SC('L1', 'Land')]); const n0 = t2.P(0).deck.battlefield.length;
  applyEffects(t2.game, PID(t2), r.effects, { sourceId: null });
  check('no legendary creature: nothing is revealed', t2.P(0).deck.battlefield.length === n0 && t2.P(0).deck.remainingLibrary[0].instanceId === c2[0].instanceId);
}

section('Dino DNA: a token copy of the creature card it exiled, as a 6/6 green Dinosaur with trample');
{
  const r = comp("Create a token that's a copy of target creature card exiled with this artifact, except it's a 6/6 green Dinosaur creature with trample.", 'Dino DNA');
  check('reads with a linked target', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'linked-target' && r.effects[0].kind === 'copy-of', JSON.stringify(r));
  check('a different subtype word is not read', !comp("Create a token that's a copy of target creature card exiled with this artifact, except it's a 6/6 green Banana creature with trample.").supported);
  const t = base(); const dna = mk(t, 0, 'battlefield', SC('Dino DNA', 'Artifact'));
  const bear = mk(t, 1, 'graveyard', SC('Elf Warrior', 'Creature — Elf Warrior', 'Whenever this creature attacks, draw a card.', { p: 2, t: 2, colors: ['G'] }));
  applyEffects(t.game, PID(t), comp('Exile target creature card from a graveyard.').effects, { sourceId: dna.instanceId, grave0: bear.instanceId });
  const linked = (dna.linkedExile || []).includes(bear.instanceId);
  applyEffects(t.game, PID(t), r.effects, { sourceId: dna.instanceId, [r.requirements[0].bind]: bear.instanceId });
  const tok = t.P(0).deck.battlefield.find(c => c.token && definitionFor(t.game, c)?.name === 'Elf Warrior');
  const d = tok && definitionFor(t.game, tok);
  check('the exile was linked to Dino DNA', linked, JSON.stringify(dna.linkedExile));
  check('a token copy exists', !!tok);
  check('it is a 6/6 Dinosaur with trample', !!d && String(d.power) === '6' && String(d.toughness) === '6' && /Dinosaur/.test(d.typeLine) && !/Elf/.test(d.typeLine.split('—')[1] || ''), JSON.stringify([d?.power, d?.toughness, d?.typeLine]));
  check('the original card stays exiled', (t.P(0).deck.exile.concat(t.P(1).deck.exile)).some(c => c.instanceId === bear.instanceId));
}

section('Jolted Awake: two energy, then pay energy equal to its mana value to return it');
{
  const r = comp("Choose up to one target artifact or creature card in your graveyard. You get {E}{E}. Then you may pay an amount of {E} equal to that card's mana value. If you do, return it from your graveyard to the battlefield.", 'Jolted Awake');
  check('reads: optional target, a yes/no for the payment', r.supported && r.requirements[0].optional === true && r.requirements[1].kind === 'yes-no', JSON.stringify(r.requirements));
  const mkRun = (energy, cmc, pay, pick = true) => {
    const t = base(); t.P(0).counters = { ...(t.P(0).counters || {}), energy };
    const c = mk(t, 0, 'graveyard', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2, cmc }));
    applyEffects(t.game, PID(t), r.effects, { sourceId: null, [r.requirements[0].bind]: pick ? c.instanceId : null, [r.requirements[1].bind]: pay });
    return { t, c, e: Number(t.P(0).counters.energy || 0) };
  };
  let o = mkRun(0, 2, true);
  check('0 + 2 energy, a 2-drop: paid, returned, 0 energy left', inZone(o.t, 0, 'battlefield', o.c) && o.e === 0, `${o.e}`);
  o = mkRun(0, 3, true);
  check('a 3-drop with only 2 energy: stays, energy kept', inZone(o.t, 0, 'graveyard', o.c) && o.e === 2, `${o.e}`);
  o = mkRun(3, 3, true);
  check('3 + 2 energy, a 3-drop: returned, 2 left', inZone(o.t, 0, 'battlefield', o.c) && o.e === 2, `${o.e}`);
  o = mkRun(3, 1, false);
  check('declined: stays, energy kept (5)', inZone(o.t, 0, 'graveyard', o.c) && o.e === 5, `${o.e}`);
  o = mkRun(0, 1, true, false);
  check('no target chosen: only the energy', o.e === 2 && inZone(o.t, 0, 'graveyard', o.c));
}

done();
