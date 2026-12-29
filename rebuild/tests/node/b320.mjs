// Card rules batch 72 (agent A): by-hand cards from the popularity list, played through the real engine.   node tests/node/b320.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(320);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, definitionFor, locateCardInGame } from '../../src/engine/effects.js';
import { queueTriggers, collectTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { gatherRequirements } from '../../src/game/requirements.js';
import { castModes, costChanges } from '../../src/game/casting.js';
import { activationOnlyReasonB64R } from '../../src/engine/activation-b64r.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.mv || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b320-def-${++uid}`;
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
const top = (t, i, cards) => { const lib = t.P(i).deck.remainingLibrary; return cards.slice().reverse().map(s => { const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); return c; }).reverse(); };
const where = (t, id) => locateCardInGame(t.game, id)?.zone || 'gone';
const bear = (name = 'Bear', p = 2, tough = 2, x = {}) => SC(name, x.type || 'Creature — Bear', '', { p, t: tough, ...x });
/** Play a wording: answer its requirements (pick(decision) → value), then apply it as player 0. */
function play(t, text, { name = 'Test Card', bindings = {}, pick } = {}) {
  const r = comp(text, name), b = { sourceId: null, ...bindings };
  if (r.requirements.length) gatherRequirements(t.game, { player: t.P(0), sourceName: name, source: b.sourceId ? locateCardInGame(t.game, b.sourceId)?.card : null }, r.requirements, b, (key, build) => pick(build()));
  applyEffects(t.game, t.P(0).playerId, r.effects, b);
  return { r, b };
}
const fighting = (t, attackers, defender = 1) => { t.game.phase = 'declare-attackers'; t.game.combatState = { attackers: attackers.map(a => ({ playerId: t.P(0).playerId, instanceId: a.instanceId, defenderId: t.P(defender).playerId, targetId: null })), defenders: [t.P(defender).playerId] }; };

section('Wash Out');
{
  const t = base();
  const red = mk(t, 1, 'battlefield', bear('Red', 2, 2, { colors: ['R'] })), green = mk(t, 1, 'battlefield', bear('Green', 2, 2, { colors: ['G'] })), mine = mk(t, 0, 'battlefield', bear('MyRed', 2, 2, { colors: ['R', 'W'] }));
  play(t, "Return all permanents of the color of your choice to their owners' hands.", { pick: () => 'R' });
  check('red permanents of both players return', where(t, red.instanceId) === 'hand' && where(t, mine.instanceId) === 'hand', [where(t, red.instanceId), where(t, mine.instanceId)]);
  check('a green one stays', where(t, green.instanceId) === 'battlefield');
}

section('Silumgar');
{
  const t = base();
  const theirs = mk(t, 1, 'battlefield', bear('Theirs', 3, 3)), mine = mk(t, 0, 'battlefield', bear('Mine', 3, 3));
  play(t, 'Creatures defending player controls get -1/-1 until end of turn.', { bindings: { defendingPlayer: t.P(1).playerId } });
  const d = c => definitionFor(t.game, c);
  check("only the defending player's creatures shrink", effectivePower(theirs, d(theirs), t.game) === 2 && effectiveToughness(mine, d(mine), t.game) === 3);
  const dragon = mk(t, 0, 'battlefield', bear('Wyrm', 4, 4, { type: 'Creature — Dragon' }));
  const silumgar = mk(t, 0, 'battlefield', SC('Silumgar, the Drifting Death', 'Legendary Creature — Dragon', 'Flying, hexproof\nWhenever a Dragon you control attacks, creatures defending player controls get -1/-1 until end of turn.', { p: 3, t: 7 }));
  fighting(t, [dragon]);
  const ev = { type: 'attacks', sourceId: dragon.instanceId, controllerId: t.P(0).playerId, defenderId: t.P(1).playerId, typeLine: 'Creature — Dragon' };
  const b = triggerBindings(t.game, { sourceId: silumgar.instanceId, event: ev });
  check('the Dragon attack trigger binds the defending player', b.defendingPlayer === t.P(1).playerId, JSON.stringify(b.defendingPlayer));
}

section('Getaway Glamer');
{
  const txt = 'Destroy target creature if no other creature has greater power.';
  const t = base(); const small = mk(t, 1, 'battlefield', bear('Small', 2, 2)), big = mk(t, 1, 'battlefield', bear('Big', 5, 5));
  play(t, txt, { pick: () => small.instanceId });
  check('a bigger creature exists: nothing is destroyed', where(t, small.instanceId) === 'battlefield' && where(t, big.instanceId) === 'battlefield');
  play(t, txt, { pick: () => big.instanceId });
  check('the biggest one is destroyed', where(t, big.instanceId) === 'graveyard');
}

section('Ral Zarek +1');
{
  const t = base(); const a = mk(t, 1, 'battlefield', bear('A')), b = mk(t, 0, 'battlefield', bear('B')); b.tapped = true;
  const r = comp('Tap target permanent, then untap another target permanent.');
  check('two separate targets', r.requirements.length === 2 && r.requirements[0].bind !== r.requirements[1].bind && r.requirements[1].excludeBind === r.requirements[0].bind, JSON.stringify(r.requirements));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: a.instanceId, target1: b.instanceId });
  check('the first is tapped, the second untapped', a.tapped === true && b.tapped === false);
}

section('Molten Primordial');
{
  const t = base(); const x = mk(t, 1, 'battlefield', bear('Victim')); x.tapped = true;
  play(t, 'For each opponent, gain control of up to one target creature that player controls until end of turn. Untap those creatures. They gain haste until end of turn.', { pick: () => x.instanceId });
  check('the creature is yours and untapped', (x.controllerId || '') === t.P(0).playerId && !x.tapped, [x.controllerId, x.tapped]);
  const t2 = base(); const y = mk(t2, 1, 'battlefield', bear('Spared'));
  play(t2, 'For each opponent, gain control of up to one target creature that player controls until end of turn. Untap those creatures. They gain haste until end of turn.', { pick: () => null });
  check('none chosen: nothing changes control', t2.P(1).deck.battlefield.includes(y));
}

section("Storm King's Thunder");
{
  const t = base();
  play(t, 'When you next cast an instant or sorcery spell this turn, copy that spell X times. You may choose new targets for the copies.', { bindings: { X: 3 }, pick: () => 3 });
  const perm = (t.P(0).temporaryPermissions || []).find(p => p.kind === 'b159A-next-copy');
  check('three copies are waiting for the next instant or sorcery', perm?.copies === 3, JSON.stringify(perm));
}
{
  // cast a real instant and count the copies
  const t = newGame(['simic', 'simic']); t.keepAll(); t.autoPass = false;
  const settle = () => { for (let g = 0; g < 30; g++) { const d = t.decision(); if (!d) break; const open = (d.options || []).filter(o => !o.disabled); const v = d.kind === 'choose-many' ? open.slice(0, d.min || 0).map(o => o.id) : d.kind === 'confirm' ? true : open[0]?.id; const x = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false }); if (!x.ok) throw new Error(x.error); } };
  t.give(0, 'Forest', 'battlefield');
  const c = t.give(0, 'Island', 'hand'); t.game.cardDefinitions[c.definitionId] = { ...t.game.cardDefinitions[c.definitionId], name: 'Gain', typeLine: 'Instant', manaCost: '{G}', manaValue: 1, cmc: 1, oracleText: 'You gain 1 life.' };
  play(t, 'When you next cast an instant or sorcery spell this turn, copy that spell X times. You may choose new targets for the copies.', { bindings: { X: 3 }, pick: () => 3 });
  const life0 = t.P(0).life;
  t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0)); settle();
  for (let n = 0; n < 12 && (t.game.stack.length || t.decision()); n++) { t.passAll(); settle(); }
  check('the spell and three copies resolve', t.P(0).life === life0 + 4, `${life0} -> ${t.P(0).life}, stack ${t.game.stack.length}`);
}

section('Yuffie');
{
  const text = 'Gain control of target noncreature artifact for as long as you control Yuffie. Then you may attach an Equipment you control to Yuffie.';
  const t = base();
  const yuffie = mk(t, 0, 'battlefield', bear('Yuffie, Materia Hunter', 3, 3, { type: 'Legendary Creature — Human Ninja' }));
  const rock = mk(t, 1, 'battlefield', SC('Rock', 'Artifact')), sword = mk(t, 0, 'battlefield', SC('Blade', 'Artifact — Equipment', 'Equipped creature gets +2/+0.\nEquip {2}'));
  const r = comp(text, 'Yuffie, Materia Hunter');
  check('reads with her short name', r.supported, JSON.stringify(r));
  play(t, text, { name: 'Yuffie, Materia Hunter', bindings: { sourceId: yuffie.instanceId }, pick: d => (d.options.some(o => o.id === rock.instanceId) ? rock.instanceId : sword.instanceId) });
  check('the artifact is yours', t.P(0).deck.battlefield.some(c => c.instanceId === rock.instanceId));
  check('the Equipment is attached to Yuffie', sword.attachedTo === yuffie.instanceId, sword.attachedTo);
}

section('Heartless Conscription');
{
  const t = base(); const theirs = mk(t, 1, 'battlefield', bear('Taken', 2, 2, { cost: '{1}{R}', colors: ['R'] })), mine = mk(t, 0, 'battlefield', bear('Own'));
  const spell = mk(t, 0, 'graveyard', SC('Heartless Conscription', 'Sorcery', ''));
  const { r } = play(t, 'Exile all creatures. For each card exiled this way, you may play that card for as long as it remains exiled, and mana of any type can be spent to cast that spell. Exile Heartless Conscription.', { name: 'Heartless Conscription', bindings: { sourceId: spell.instanceId } });
  check('the creatures are exiled', where(t, theirs.instanceId) === 'exile' && where(t, mine.instanceId) === 'exile');
  check('you may play both, any mana', theirs.playPermission?.playerId === t.P(0).playerId && theirs.playPermission.anyMana && theirs.playPermission.until === 'forever' && mine.playPermission?.playerId === t.P(0).playerId, JSON.stringify(theirs.playPermission));
  check('the spell exiles itself', r.effects.some(e => e.kind === 'exile-self'));
}

section('Ixhel');
{
  const txt = 'Each opponent who has three or more poison counters exiles the top card of their library face down. You may look at and play those cards for as long as they remain exiled, and you may spend mana as though it were mana of any color to cast those spells.';
  const t = base(); const [c] = top(t, 1, [bear('Stolen')]);
  t.P(1).poison = 2; play(t, txt);
  check('two poison: nothing is exiled', t.P(1).deck.remainingLibrary[0]?.instanceId === c.instanceId, where(t, c.instanceId));
  t.P(1).poison = 3; play(t, txt);
  const h = locateCardInGame(t.game, c.instanceId);
  check('three poison: exiled face down and playable by you', h?.zone === 'exile' && h.card.hiddenExile && h.card.playPermission?.playerId === t.P(0).playerId && h.player?.playerId === t.P(0).playerId, JSON.stringify([h?.zone, h?.card?.hiddenExile, h?.player?.displayName]));
}

section('Cruel Ultimatum');
{
  const txt = 'Target opponent sacrifices a creature of their choice, discards three cards, then loses 5 life. You return a creature card from your graveyard to your hand, draw three cards, then gain 5 life.';
  const t = base();
  const victim = mk(t, 1, 'battlefield', bear('Victim')); const hand = [1, 2, 3].map(n => mk(t, 1, 'hand', bear(`H${n}`))); const dead = mk(t, 0, 'graveyard', bear('Dead'));
  const l1 = t.P(1).life, l0 = t.P(0).life;
  play(t, txt, { pick: d => (d.kind === 'choose-many' ? d.options.slice(0, d.max).map(o => o.id) : d.options.some(o => o.id === t.P(1).playerId) ? t.P(1).playerId : d.options[0].id) });
  check('opponent sacrifices, discards three, loses 5', where(t, victim.instanceId) === 'graveyard' && hand.every(c => where(t, c.instanceId) === 'graveyard') && t.P(1).life === l1 - 5, `${where(t, victim.instanceId)} ${t.P(1).deck.hand.length} ${t.P(1).life}`);
  check('you return the card, draw three, gain 5', where(t, dead.instanceId) === 'hand' && t.P(0).deck.hand.length === 4 && t.P(0).life === l0 + 5, `${t.P(0).deck.hand.length} ${t.P(0).life}`);
}

section('Raph & Mikey');
{
  const t = base();
  const turtle = mk(t, 0, 'battlefield', bear('Raph & Mikey, Troublemakers', 4, 4));
  const [land, creature] = top(t, 0, [SC('Land', 'Land'), bear('Found')]);
  fighting(t, [turtle]);
  play(t, 'Reveal cards from the top of your library until you reveal a creature card. Put that card onto the battlefield tapped and attacking and the rest on the bottom of your library in a random order.', { bindings: { sourceId: turtle.instanceId } });
  check('the creature enters tapped and attacking', where(t, creature.instanceId) === 'battlefield' && creature.tapped && t.game.combatState.attackers.some(a => a.instanceId === creature.instanceId && a.defenderId === t.P(1).playerId));
  check('the other revealed card goes to the bottom', t.P(0).deck.remainingLibrary.at(-1)?.instanceId === land.instanceId);
}

section('Owlbear Cub');
{
  const t = base();
  const cub = mk(t, 0, 'battlefield', SC('Owlbear Cub', 'Creature — Bird Bear', "Mama's Coming — Whenever this creature attacks a player who controls eight or more lands, look at the top eight cards of your library. You may put a creature card from among them onto the battlefield tapped and attacking that player. Put the rest on the bottom of your library in a random order.", { p: 3, t: 3 }));
  const ev = { type: 'attacks', sourceId: cub.instanceId, controllerId: t.P(0).playerId, defenderId: t.P(1).playerId };
  const fires = () => collectTriggers(t.game, ev).filter(x => x.sourceId === cub.instanceId).length;
  for (let i = 0; i < 7; i++) mk(t, 1, 'battlefield', SC(`L${i}`, 'Basic Land — Forest'));
  check('seven lands: no trigger', fires() === 0, fires());
  mk(t, 1, 'battlefield', SC('L8', 'Basic Land — Forest'));
  check('eight lands: it triggers', fires() === 1, fires());
  const [found] = top(t, 0, [bear('Cubling')]);
  fighting(t, [cub]);
  play(t, 'Look at the top eight cards of your library. You may put a creature card from among them onto the battlefield tapped and attacking that player. Put the rest on the bottom of your library in a random order.', { bindings: { sourceId: cub.instanceId, defendingPlayer: t.P(1).playerId }, pick: d => (d.kind === 'choose-many' ? [found.instanceId] : 'ok') });
  check('the creature enters tapped and attacking that player', found.tapped && t.game.combatState.attackers.some(a => a.instanceId === found.instanceId && a.defenderId === t.P(1).playerId), where(t, found.instanceId));
}

section('Djeru and Hazoret');
{
  const t = base();
  const [legend] = top(t, 0, [bear('Old One', 6, 6, { type: 'Legendary Creature — Giant', cost: '{6}{G}' })]);
  play(t, 'Look at the top six cards of your library. You may exile a legendary creature card from among them. Put the rest on the bottom of your library in a random order. Until end of turn, you may cast the exiled card without paying its mana cost.', { pick: d => [legend.instanceId] });
  const d = mk(t, 0, 'battlefield', SC('Djeru and Hazoret', 'Legendary Creature — Human God', 'As long as you have one or fewer cards in hand, Djeru and Hazoret has vigilance and haste.', { p: 5, t: 4 }));
  const has = () => ['Vigilance', 'Haste'].every(k => cardHasKeyword(d, definitionFor(t.game, d), k, t.game));
  check('vigilance and haste with no cards in hand', has());
  mk(t, 0, 'hand', bear('h1')); mk(t, 0, 'hand', bear('h2'));
  check('not with two cards in hand', !has());
  check('the legend is exiled and castable free this turn', where(t, legend.instanceId) === 'exile' && legend.playPermission?.free && legend.playPermission.until === 'turn', JSON.stringify(legend.playPermission));
}

section('Nahiri, Forged in Fury');
{
  const txt = 'Exile the top card of your library. You may play that card this turn. You may cast Equipment spells this way without paying their mana costs.';
  const t = base(); const [eq] = top(t, 0, [SC('Axe', 'Artifact — Equipment', 'Equip {1}', { cost: '{3}' })]);
  play(t, txt);
  check('an Equipment is free', where(t, eq.instanceId) === 'exile' && eq.playPermission?.free === true);
  const [beast] = top(t, 0, [bear('Beast', 3, 3, { cost: '{3}' })]);
  play(t, txt);
  check('another card is not', beast.playPermission && beast.playPermission.free === false && beast.playPermission.until === 'turn');
}

section('Will, Scion of Peace');
{
  const txt = 'Spells you cast this turn that are white and/or blue cost {X} less to cast, where X is the amount of life you gained this turn. Activate only as a sorcery.';
  const t = base();
  applyEffects(t.game, t.P(0).playerId, comp('You gain 3 life.').effects, { sourceId: null, onEvent: e => queueTriggers(t.game, e) });
  play(t, txt);
  const W = mk(t, 0, 'hand', bear('W', 2, 2, { colors: ['W'], cost: '{4}{W}', mv: 5 })), R = mk(t, 0, 'hand', bear('R', 2, 2, { colors: ['R'], cost: '{4}{R}', mv: 5 }));
  const delta = c => costChanges(t.game, t.P(0), definitionFor(t.game, c), c)?.delta;
  check('white spells cost 3 less, red ones do not', delta(W) === -3 && delta(R) === 0, JSON.stringify([delta(W), delta(R)]));
}

section('Grand Warlord Radha');
{
  const t = base(); const a = mk(t, 0, 'battlefield', bear('A')), b = mk(t, 0, 'battlefield', bear('B')), c = mk(t, 0, 'battlefield', bear('C'));
  fighting(t, [a, b, c]);
  play(t, "Add that much mana in any combination of {R} and/or {G}. Until end of turn, you don't lose this mana as steps and phases end.", { pick: () => 2 });
  check('three attackers: two red and one green', t.P(0).mana.floating.R === 2 && t.P(0).mana.floating.G === 1, JSON.stringify(t.P(0).mana.floating));
}

section('Tomb Tyrant');
{
  const t = base(); const z = () => mk(t, 0, 'graveyard', bear('Z', 2, 2, { type: 'Creature — Zombie' }));
  const tyrant = mk(t, 0, 'battlefield', SC('Tomb Tyrant', 'Creature — Zombie Noble', '{2}{B}, {T}, Sacrifice a creature: Return a Zombie creature card at random from your graveyard to the battlefield. Activate only during your turn and only if there are at least three Zombie creature cards in your graveyard.', { p: 3, t: 3 }));
  const d = definitionFor(t.game, tyrant), ab = { id: 'ability-0', text: d.oracleText };
  t.game.activePlayerId = t.P(0).playerId;
  z(); z();
  const why = () => activationOnlyReasonB64R(t.game, t.P(0), tyrant, ab, d);
  check('two Zombie cards: not allowed', !!why(), why());
  z();
  check('three: allowed', why() === null, why());
}

section('Fractured Powerstone');
check('rolling the planar die reads', comp('Roll the planar die. Activate only as a sorcery.').supported);

done();
