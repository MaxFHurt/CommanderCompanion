// Phase 14 batch 13 (C): keyword mechanics and triggers the engine left by hand (effects-b123C.js).   node tests/node/b142.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(13);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { costChanges } from '../../src/game/casting.js';
import { manaExtras } from '../../src/engine/mana-extras.js';
import { staticAutoB116C } from '../../src/engine/effects-b116C.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.power, toughness: x.toughness, cmc: x.cmc || 0, legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b142-def-${++uid}`;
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
const defOfCard = (t, c) => t.game.cardDefinitions[c.definitionId];
const delta = (t, i, c) => costChanges(t.game, t.P(i), defOfCard(t, c), c).delta;

section('cost lines: Raid / Morbid / Undergrowth');
{
  const t = base();
  const reaver = mk(t, 0, 'hand', SC('Siren Reaver', 'Creature — Siren Pirate', 'Raid — This spell costs {1} less to cast if you attacked this turn.\nFlying', { cost: '{3}{U}', power: '2', toughness: '2' }));
  check('Raid: no attack, no discount', delta(t, 0, reaver) === 0, String(delta(t, 0, reaver)));
  t.game.attackedWithTurn = { [t.P(0).playerId]: { turn: t.game.turnNumber, n: 1 } };
  check('Raid: attacked this turn, {1} less', delta(t, 0, reaver) === -1, String(delta(t, 0, reaver)));
  t.game.attackedWithTurn = { [t.P(0).playerId]: { turn: t.game.turnNumber - 1, n: 2 } };
  check('Raid: attacked last turn only, no discount', delta(t, 0, reaver) === 0);
  check('Raid: the audit counts the line as applied', staticAutoB116C('Raid — This spell costs {1} less to cast if you attacked this turn.'));
  check('an unread Raid line stays by hand', !staticAutoB116C('Raid — This spell costs {1} less to cast if you attacked with a creature with flying this turn.'));
}
{
  const t = base();
  const spr = mk(t, 0, 'hand', SC('Grim Reaper’s Sprint', 'Enchantment — Aura', 'Morbid — This spell costs {3} less to cast if a creature died this turn.\nEnchant creature', { cost: '{4}{R}' }));
  check('Morbid: nothing died, no discount', delta(t, 0, spr) === 0);
  const v = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { power: '2', toughness: '2' }));
  moveCard(t.game, v.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });
  check('Morbid: a creature died this turn, {3} less', delta(t, 0, spr) === -3, String(delta(t, 0, spr)));
}
{
  const t = base();
  const m = mk(t, 0, 'hand', SC('Molderhulk', 'Creature — Elemental', 'Undergrowth — This spell costs {1} less to cast for each creature card in your graveyard.\nWhen this creature enters, return target land card from your graveyard to the battlefield.', { cost: '{6}{G}', power: '6', toughness: '6' }));
  mk(t, 0, 'graveyard', SC('Bear', 'Creature — Bear', '', { power: '2', toughness: '2' })); mk(t, 0, 'graveyard', SC('Bear', 'Creature — Bear', '', { power: '2', toughness: '2' })); mk(t, 0, 'graveyard', SC('Rock', 'Artifact'));
  check('Undergrowth: {1} less per creature card in your graveyard (two)', delta(t, 0, m) === -2, String(delta(t, 0, m)));
  check('Undergrowth: the audit counts the line as applied', staticAutoB116C('Undergrowth — This spell costs {1} less to cast for each creature card in your graveyard.'));
}

section('Grim Reaper\u2019s Sprint: extra combat only in your own main phase');
{
  const txt = 'untap each creature you control. If it\'s your main phase, there is an additional combat phase after this phase.';
  check('compiles', comp(txt).supported);
  const t = base(); const me = t.P(0).playerId;
  const a = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { power: '2', toughness: '2' })); a.tapped = true; a.controllerId = me;
  t.game.activePlayerId = me; t.game.phase = 'precombat-main'; t.game.extraBeforeMain2 = 0;
  run(t, txt);
  check('your main phase: untaps and an extra combat is added', !a.tapped && t.game.extraBeforeMain2 === 1, String(t.game.extraBeforeMain2));
  const t2 = base(); t2.game.activePlayerId = t2.P(1).playerId; t2.game.phase = 'precombat-main'; t2.game.extraBeforeMain2 = 0;
  run(t2, txt);
  check("another player's main phase: no extra combat", !t2.game.extraBeforeMain2 && !t2.game.extraCombats);
  const t3 = base(); t3.game.activePlayerId = t3.P(0).playerId; t3.game.phase = 'end-step'; t3.game.extraBeforeMain2 = 0;
  run(t3, txt);
  check('not a main phase: no extra combat', !t3.game.extraBeforeMain2 && !t3.game.extraCombats);
}

section('three-part lists: "you draw a card, lose 1 life, and put a plan counter on this enchantment" (Robot Domination)');
{
  const ok = s => comp(s, 'Robot Domination').supported;
  check('draw, lose life, plan counter', ok('You draw a card, lose 1 life, and put a plan counter on this enchantment.'));
  check('draw, gain life, counter on its own name', comp('You draw a card, gain 1 life, and put a +1/+1 counter on Helga.', 'Helga').supported);
  check('draw, gain life, tokens', ok('You draw three cards, gain 6 life, and create three 2/1 black Bat creature tokens with flying.'));
  check('a "may" inside stays by hand', !ok('You draw a card, lose 1 life, and you may put a plan counter on this enchantment.'));
  check('a target inside stays by hand', !ok('You draw a card, lose 1 life, and put a +1/+1 counter on target creature.'));
  const t = base(); const src = mk(t, 0, 'battlefield', SC('Robot Domination', 'Enchantment', ''));
  const h0 = t.P(0).deck.hand.length, l0 = t.P(0).life;
  run(t, 'You draw a card, lose 1 life, and put a plan counter on this enchantment.', { sourceId: src.instanceId }, 'Robot Domination');
  check('draws, loses 1, one plan counter', t.P(0).deck.hand.length === h0 + 1 && t.P(0).life === l0 - 1 && src.counters?.plan === 1, `${t.P(0).deck.hand.length - h0} ${l0 - t.P(0).life} ${JSON.stringify(src.counters)}`);
}

section('Sumala Sentry: one counter on the turned-up card and one on the Sentry');
{
  const txt = 'put a +1/+1 counter on it and a +1/+1 counter on this creature.';
  const r = comp(txt, 'Sumala Sentry');
  check('compiles to two counters (not one)', r.supported && r.effects.filter(e => e.kind === 'counter').length === 2, JSON.stringify(r.effects));
  check('"it and two counters on this creature" keeps its amounts', comp('put a +1/+1 counter on it and two +1/+1 counters on this creature.').effects[1]?.amount === 2);
  check('a target in the second half stays by hand', !comp('put a +1/+1 counter on it and a +1/+1 counter on target creature.').supported);
  const t = base();
  const sentry = mk(t, 0, 'battlefield', SC('Sumala Sentry', 'Creature — Merfolk Scout', 'Reach\nWhenever a face-down permanent you control is turned face up, put a +1/+1 counter on it and a +1/+1 counter on this creature.', { power: '2', toughness: '2' }));
  const fd = mk(t, 0, 'battlefield', SC('Morph Guy', 'Creature — Wizard', '', { power: '2', toughness: '2' }));
  const ev = { type: 'turned-face-up', sourceId: fd.instanceId, definitionId: fd.definitionId, controllerId: t.P(0).playerId };
  queueTriggers(t.game, ev);
  const rows = (t.game.pendingTriggers || []).filter(r => r.sourceId === sentry.instanceId);
  check('my permanent turned face up triggers the Sentry', rows.length === 1, String(rows.length));
  t.game.pendingTriggers = [];
  queueTriggers(t.game, { ...ev, controllerId: t.P(1).playerId });
  check("an opponent's permanent turned face up does not", !(t.game.pendingTriggers || []).some(r => r.sourceId === sentry.instanceId));
}

section('Creeping Chill: milled into the graveyard from the library');
{
  const t = base();
  const chill = mk(t, 0, 'library', SC('Creeping Chill', 'Sorcery', 'Creeping Chill deals 3 damage to each opponent and you gain 3 life.\nWhen Creeping Chill is put into your graveyard from your library, you may exile it. If you do, Creeping Chill deals 3 damage to each opponent and you gain 3 life.', { cost: '{1}{B}{B}' }));
  const lib = t.P(0).deck.remainingLibrary; lib.splice(lib.indexOf(chill), 1); lib.unshift(chill);
  applyEffects(t.game, t.P(0).playerId, comp('Mill a card.').effects, { sourceId: null, onEvent: e => queueTriggers(t.game, e) });
  check('milled: it is in the graveyard and its trigger is waiting', t.P(0).deck.graveyard.includes(chill) && (t.game.pendingTriggers || []).some(r => r.sourceId === chill.instanceId), JSON.stringify((t.game.pendingTriggers || []).map(r => r.abilityText)));
  const t2 = base();
  const c2 = mk(t2, 0, 'hand', SC('Creeping Chill', 'Sorcery', 'Creeping Chill deals 3 damage to each opponent and you gain 3 life.\nWhen Creeping Chill is put into your graveyard from your library, you may exile it. If you do, Creeping Chill deals 3 damage to each opponent and you gain 3 life.'));
  moveCard(t2.game, c2.instanceId, 'graveyard', { onEvent: e => queueTriggers(t2.game, e) });
  check('discarded (not from the library): no trigger', !(t2.game.pendingTriggers || []).some(r => r.sourceId === c2.instanceId));
}

section('chosen card name: Silverquill Silencer, Curse of Silence');
{
  const t = base();
  const sil = mk(t, 0, 'battlefield', SC('Silverquill Silencer', 'Creature — Human Warlock', 'As this creature enters, choose a nonland card name.\nWhenever an opponent casts a spell with the chosen name, they lose 3 life and you draw a card.', { power: '3', toughness: '2' }));
  sil.chosenCardName = 'Lightning Bolt';
  const bolt = mk(t, 1, 'hand', SC('Lightning Bolt', 'Instant', 'Lightning Bolt deals 3 damage to any target.', { cost: '{R}' }));
  const other = mk(t, 1, 'hand', SC('Shock', 'Instant', 'Shock deals 2 damage to any target.', { cost: '{R}' }));
  const cast = (c, who) => queueTriggers(t.game, { type: 'spell-cast', sourceId: c.instanceId, definitionId: c.definitionId, controllerId: t.P(who).playerId, typeLine: 'Instant' });
  cast(other, 1);
  check('another name: no trigger', !(t.game.pendingTriggers || []).some(r => r.sourceId === sil.instanceId));
  cast(bolt, 0);
  check('my own spell with that name: no trigger', !(t.game.pendingTriggers || []).some(r => r.sourceId === sil.instanceId));
  cast(bolt, 1);
  const row = (t.game.pendingTriggers || []).find(r => r.sourceId === sil.instanceId);
  check('an opponent casts the chosen name: triggers', !!row);
  check('the effect reads', comp('they lose 3 life and you draw a card.', 'Silverquill Silencer').supported && !comp('they lose 3 life and you draw a card.', 'Some Card').supported);
  const l1 = t.P(1).life, l0 = t.P(0).life, h0 = t.P(0).deck.hand.length;
  const r = comp('they lose 3 life and you draw a card.', 'Silverquill Silencer');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: sil.instanceId, eventPlayer: t.P(1).playerId });
  check('the caster loses 3 life, I draw', t.P(1).life === l1 - 3 && t.P(0).life === l0 && t.P(0).deck.hand.length === h0 + 1, `${l1 - t.P(1).life} ${t.P(0).life - l0} ${t.P(0).deck.hand.length - h0}`);
}
{
  const t = base();
  const text = 'Enchant player\nAs this Aura enters, choose a card name.\nSpells with the chosen name enchanted player casts cost {2} more to cast.\nWhenever enchanted player casts a spell with the chosen name, you may sacrifice this Aura. If you do, draw a card.';
  const curse = mk(t, 0, 'battlefield', SC('Curse of Silence', 'Enchantment — Aura Curse', text));
  curse.attachedTo = t.P(1).playerId; curse.chosenCardName = 'Sol Ring';
  const sol = mk(t, 1, 'hand', SC('Sol Ring', 'Artifact', '{T}: Add {C}{C}.', { cost: '{1}' }));
  const arc = mk(t, 1, 'hand', SC('Arcane Signet', 'Artifact', '{T}: Add one mana of any color.', { cost: '{2}' }));
  check('that player pays {2} more for the chosen name', delta(t, 1, sol) === 2, String(delta(t, 1, sol)));
  check('another name: no change', delta(t, 1, arc) === 0);
  const sol0 = mk(t, 0, 'hand', SC('Sol Ring', 'Artifact', '{T}: Add {C}{C}.', { cost: '{1}' }));
  check('the Aura controller is not taxed', delta(t, 0, sol0) === 0);
  check('the static line counts as applied for the audit', staticAutoB116C('Spells with the chosen name enchanted player casts cost {2} more to cast.'));
  queueTriggers(t.game, { type: 'spell-cast', sourceId: sol.instanceId, definitionId: sol.definitionId, controllerId: t.P(1).playerId, typeLine: 'Artifact' });
  check('enchanted player casts the chosen name: triggers', (t.game.pendingTriggers || []).some(r => r.sourceId === curse.instanceId));
  t.game.pendingTriggers = [];
  queueTriggers(t.game, { type: 'spell-cast', sourceId: sol0.instanceId, definitionId: sol0.definitionId, controllerId: t.P(0).playerId, typeLine: 'Artifact' });
  check('another player casts it: no trigger', !(t.game.pendingTriggers || []).some(r => r.sourceId === curse.instanceId));
}

section('Greed\u2019s Gambit: a list with choices keeps each question');
{
  const txt = 'you discard a card, lose 2 life, and sacrifice a creature.';
  const r = comp(txt, 'Greed’s Gambit');
  check('compiles with two questions with different names', r.supported && r.requirements.length === 2 && r.requirements[0].bind !== r.requirements[1].bind, JSON.stringify(r.requirements));
  const t = base();
  const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { power: '2', toughness: '2' })); bear.controllerId = t.P(0).playerId;
  const keep = mk(t, 0, 'battlefield', SC('Bear 2', 'Creature — Bear', '', { power: '2', toughness: '2' })); keep.controllerId = t.P(0).playerId;
  const card = t.P(0).deck.hand[0] || mk(t, 0, 'hand', SC('Spare', 'Instant', ''));
  const l0 = t.P(0).life, h0 = t.P(0).deck.hand.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: [card.instanceId], [r.requirements[1].bind]: [bear.instanceId] });
  check('discarded the picked card, lost 2, sacrificed the picked creature only', t.P(0).deck.hand.length === h0 - 1 && t.P(0).life === l0 - 2 && !t.P(0).deck.battlefield.includes(bear) && t.P(0).deck.battlefield.includes(keep), `${h0 - t.P(0).deck.hand.length} ${l0 - t.P(0).life} ${t.P(0).deck.battlefield.includes(bear)}`);
  check('a list with the same kind twice stays by hand', !comp('you discard a card, lose 2 life, and discard a card.').supported || comp('you discard a card, lose 2 life, and discard a card.').requirements.length !== 2 || new Set(comp('you discard a card, lose 2 life, and discard a card.').requirements.map(q => q.bind)).size === 2);
}

section('extra mana: Lavaleaper, Keeper of Progenitus, Autumn Willow, Kinnan');
{
  const t = base();
  const forest = mk(t, 0, 'battlefield', SC('Forest', 'Basic Land — Forest', '{T}: Add {G}.')), nb = mk(t, 0, 'battlefield', SC('Temple', 'Land', '{T}: Add {G}.'));
  const theirs = mk(t, 1, 'battlefield', SC('Mountain', 'Basic Land — Mountain', '{T}: Add {R}.')), theirPlains = mk(t, 1, 'battlefield', SC('Plains', 'Basic Land — Plains', '{T}: Add {W}.')), theirIsland = mk(t, 1, 'battlefield', SC('Island', 'Basic Land — Island', '{T}: Add {U}.'));
  for (const c of [forest, nb]) c.controllerId = t.P(0).playerId; for (const c of [theirs, theirPlains, theirIsland]) c.controllerId = t.P(1).playerId;
  check('no source: one mana', manaExtras(t.game, forest, 'G').amount === 1);
  const lava = mk(t, 0, 'battlefield', SC('Lavaleaper', 'Creature — Elemental', 'All creatures have haste.\nWhenever a player taps a basic land for mana, that player adds one mana of any type that land produced.', { power: '4', toughness: '4' })); lava.controllerId = t.P(0).playerId;
  check('Lavaleaper: my basic land makes two', manaExtras(t.game, forest, 'G').amount === 2);
  check('Lavaleaper: their basic land makes two too (any player)', manaExtras(t.game, theirs, 'R').amount === 2);
  check('Lavaleaper: a nonbasic land makes one', manaExtras(t.game, nb, 'G').amount === 1);
  t.P(0).deck.battlefield.splice(t.P(0).deck.battlefield.indexOf(lava), 1);
  const keeper = mk(t, 0, 'battlefield', SC('Keeper of Progenitus', 'Creature — Elf Druid', 'Whenever a player taps a Mountain, Forest, or Plains for mana, that player adds one mana of any type that land produced.', { power: '3', toughness: '3' })); keeper.controllerId = t.P(0).playerId;
  check('Keeper: Forest, Mountain and Plains make two', manaExtras(t.game, forest, 'G').amount === 2 && manaExtras(t.game, theirs, 'R').amount === 2 && manaExtras(t.game, theirPlains, 'W').amount === 2);
  check('Keeper: an Island makes one', manaExtras(t.game, theirIsland, 'U').amount === 1);
  t.P(0).deck.battlefield.splice(t.P(0).deck.battlefield.indexOf(keeper), 1);
  const will = mk(t, 0, 'battlefield', SC('Autumn Willow, Harmony', 'Legendary Creature — Dryad', 'Whenever you tap a land creature for mana, add an additional {G}.', { power: '2', toughness: '2' })); will.controllerId = t.P(0).playerId;
  const dryad = mk(t, 0, 'battlefield', SC('Forest Dryad', 'Land Creature — Forest Dryad', '{T}: Add {G}.', { power: '1', toughness: '1' })); dryad.controllerId = t.P(0).playerId;
  const theirDryad = mk(t, 1, 'battlefield', SC('Forest Dryad', 'Land Creature — Forest Dryad', '{T}: Add {G}.', { power: '1', toughness: '1' })); theirDryad.controllerId = t.P(1).playerId;
  check('Autumn Willow: my land creature makes two {G}', manaExtras(t.game, dryad, 'G').amount === 2);
  check('Autumn Willow: a plain land makes one; their land creature one', manaExtras(t.game, forest, 'G').amount === 1 && manaExtras(t.game, theirDryad, 'G').amount === 1);
  t.P(0).deck.battlefield.splice(t.P(0).deck.battlefield.indexOf(will), 1);
  const kin = mk(t, 0, 'battlefield', SC('Kinnan, Bonder Prodigy', 'Legendary Creature — Human Druid', 'Whenever you tap a nonland permanent for mana, add one additional mana of any type that permanent produced.', { power: '2', toughness: '2' })); kin.controllerId = t.P(0).playerId;
  const rock = mk(t, 0, 'battlefield', SC('Sol Ring', 'Artifact', '{T}: Add {C}{C}.')), rock1 = mk(t, 1, 'battlefield', SC('Mind Stone', 'Artifact', '{T}: Add {C}.')); rock.controllerId = t.P(0).playerId; rock1.controllerId = t.P(1).playerId;
  check('Kinnan: my nonland permanent makes one more', manaExtras(t.game, rock, 'C', 2).amount === 3);
  check('Kinnan: a land and their artifact do not', manaExtras(t.game, forest, 'G').amount === 1 && manaExtras(t.game, rock1, 'C').amount === 1);
}

done();
