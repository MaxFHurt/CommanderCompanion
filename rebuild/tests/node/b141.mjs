// Phase 14 batch 13, agent B (effects-b123B.js): mass moves with a plain set, graveyard and library sweeps, "Create a Food token for each …".
// Each check plays the wording through the real engine (with a negative case where it matters).   node tests/node/b141.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(13);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { effectivePower } from '../../src/engine/combat.js';
import { castModes } from '../../src/game/casting.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `z${++uid}`, name, mana_cost: x.mana || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? (/Creature/.test(type) ? 1 : null), toughness: x.t ?? (/Creature/.test(type) ? 1 : null), cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b141-def-${++uid}`;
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
const onBf = (t, i, c) => t.P(i).deck.battlefield.some(x => x.instanceId === c.instanceId);
const inZone = (t, i, zone, c) => t.P(i).deck[zone].some(x => x.instanceId === c.instanceId);
const ART = 'Artifact', CRE = 'Creature — Bear', ENC = 'Enchantment', LAND = 'Land', BASIC = 'Basic Land — Forest';

section('compile: new wordings are supported, near-misses stay by hand');
for (const s of [
  'Exile all cards from your library.', 'Return all cards from your graveyard to your hand.',
  'Exile all artifact and enchantment cards from all graveyards.', "Return all artifact and enchantment cards from all graveyards to their owners' hands.",
  "Return all basic land cards from all graveyards to the battlefield tapped under their owners' control.", 'Each player returns all artifact cards from their graveyard to the battlefield.',
  'Exile this artifact and all cards from all graveyards.', 'Destroy all permanents except for artifacts and lands.',
  'Destroy each artifact, creature, and enchantment with mana value X or less.', 'Destroy all artifacts with mana value X or less.', 'Destroy all other enchantments.',
  'Return all artifacts target player owns to their hand.', "Return each other creature you control to its owner's hand.",
  "Return each other nonland permanent that entered this turn to its owner's hand.", 'Tap all nonwhite creatures.', 'Untap all creatures defending player controls.',
  'Tap all lands its controller controls.', 'Target player untaps all basic lands they control.', 'All lands gain shroud until end of turn.',
  'Create a Food token for each legendary creature you control.', 'Create a Blood token for each opponent you have.',
]) check(`supported: ${s}`, comp(s).supported, JSON.stringify(comp(s).unsupported));
for (const s of [
  'Destroy all permanents except for Wizards.', 'Destroy each Wizard with mana value X or less.', 'Return all cards from all graveyards to their owners\' hands.',
  'Exile all Wizard cards from all graveyards.', 'Create a Food token for each Wizard spell cast last turn.',
]) check(`stays by hand: ${s}`, !comp(s).supported, JSON.stringify(comp(s).effects));

section('library and graveyard sweeps');
{ // Leveler: only your own library
  const t = base(); const mine = t.P(0).deck.remainingLibrary.length, theirs = t.P(1).deck.remainingLibrary.length;
  run(t, 'Exile all cards from your library.');
  check('Leveler: your library is empty', t.P(0).deck.remainingLibrary.length === 0 && mine > 0);
  check('Leveler: the cards are in exile', t.P(0).deck.exile.length >= mine, `${t.P(0).deck.exile.length}`);
  check('Leveler: the opponent keeps their library', t.P(1).deck.remainingLibrary.length === theirs);
}
{ // Praetor's Counsel
  const t = base(); const a = mk(t, 0, 'graveyard', SC('A', CRE)), b = mk(t, 0, 'graveyard', SC('B', 'Instant')), o = mk(t, 1, 'graveyard', SC('O', CRE));
  run(t, 'Return all cards from your graveyard to your hand.');
  check("Praetor's Counsel: both your cards in hand", inZone(t, 0, 'hand', a) && inZone(t, 0, 'hand', b) && t.P(0).deck.graveyard.length === 0);
  check("Praetor's Counsel: the opponent's graveyard stays", inZone(t, 1, 'graveyard', o));
}
{ // Saprazzan Bailiff: exile, then return to OWNERS' hands
  const t = base(); const a0 = mk(t, 0, 'graveyard', SC('A0', ART)), e1 = mk(t, 1, 'graveyard', SC('E1', ENC)), c1 = mk(t, 1, 'graveyard', SC('C1', CRE)), ac = mk(t, 0, 'graveyard', SC('AC', 'Artifact Creature — Golem'));
  run(t, 'Exile all artifact and enchantment cards from all graveyards.');
  check('Bailiff ETB: artifact, enchantment and artifact creature cards exiled, the plain creature stays', !inZone(t, 0, 'graveyard', a0) && !inZone(t, 1, 'graveyard', e1) && !inZone(t, 0, 'graveyard', ac) && inZone(t, 1, 'graveyard', c1) && inZone(t, 0, 'exile', a0));
  const t2 = base(); const a2 = mk(t2, 1, 'graveyard', SC('A2', ART)), e2 = mk(t2, 0, 'graveyard', SC('E2', ENC)), c2 = mk(t2, 0, 'graveyard', SC('C2', CRE));
  run(t2, "Return all artifact and enchantment cards from all graveyards to their owners' hands.");
  check("Bailiff leaves: each card goes to its owner's hand", inZone(t2, 1, 'hand', a2) && inZone(t2, 0, 'hand', e2) && inZone(t2, 0, 'graveyard', c2));
}
{ // Planar Birth: basic lands only, tapped, under their owners' control
  const t = base(); const b0 = mk(t, 0, 'graveyard', SC('Forest', BASIC)), b1 = mk(t, 1, 'graveyard', SC('Island', 'Basic Land — Island')), nb = mk(t, 1, 'graveyard', SC('Cave', LAND)), cr = mk(t, 0, 'graveyard', SC('Bear', CRE));
  run(t, "Return all basic land cards from all graveyards to the battlefield tapped under their owners' control.");
  check('Planar Birth: both basics come back under their owners, tapped', onBf(t, 0, b0) && onBf(t, 1, b1) && !!t.P(0).deck.battlefield.find(c => c.instanceId === b0.instanceId)?.tapped && !!t.P(1).deck.battlefield.find(c => c.instanceId === b1.instanceId)?.tapped);
  check('Planar Birth: a nonbasic land and a creature stay', inZone(t, 1, 'graveyard', nb) && inZone(t, 0, 'graveyard', cr));
}
{ // Roar of Reclamation
  const t = base(); const a0 = mk(t, 0, 'graveyard', SC('A0', ART)), a1 = mk(t, 1, 'graveyard', SC('A1', ART)), c1 = mk(t, 1, 'graveyard', SC('C1', CRE));
  run(t, 'Each player returns all artifact cards from their graveyard to the battlefield.');
  check('Roar of Reclamation: each artifact returns under its owner', onBf(t, 0, a0) && onBf(t, 1, a1) && inZone(t, 1, 'graveyard', c1));
}
{ // Silent Gravestone
  const t = base(); const src = mk(t, 0, 'battlefield', SC('Silent Gravestone', ART)), a = mk(t, 0, 'graveyard', SC('A', CRE)), b = mk(t, 1, 'graveyard', SC('B', 'Sorcery'));
  run(t, 'Exile this artifact and all cards from all graveyards.', { sourceId: src.instanceId });
  check('Silent Gravestone: itself and every graveyard card exiled', !onBf(t, 0, src) && t.P(0).deck.graveyard.length === 0 && t.P(1).deck.graveyard.length === 0 && inZone(t, 0, 'exile', a) && inZone(t, 1, 'exile', b));
}

section('mass moves on the battlefield');
{ // Scourglass
  const t = base(); const art = mk(t, 0, 'battlefield', SC('Rock', ART)), land = mk(t, 1, 'battlefield', SC('Cave', LAND)), cre = mk(t, 1, 'battlefield', SC('Bear', CRE, '', { p: 2, t: 2 })), enc = mk(t, 0, 'battlefield', SC('Aura', ENC)), ac = mk(t, 1, 'battlefield', SC('Golem', 'Artifact Creature — Golem', '', { p: 1, t: 1 })), pw = mk(t, 0, 'battlefield', SC('Jace', 'Legendary Planeswalker — Jace'));
  run(t, 'Destroy all permanents except for artifacts and lands.');
  check('Scourglass: the creature, enchantment and planeswalker die', !onBf(t, 1, cre) && !onBf(t, 0, enc) && !onBf(t, 0, pw) && inZone(t, 1, 'graveyard', cre));
  check('Scourglass: artifact, land and artifact creature stay', onBf(t, 0, art) && onBf(t, 1, land) && onBf(t, 1, ac));
}
{ // Scourglass with an indestructible creature
  const t = base(); const cre = mk(t, 1, 'battlefield', SC('Hard', CRE, 'Indestructible', { p: 2, t: 2, keywords: ['Indestructible'] }));
  run(t, 'Destroy all permanents except for artifacts and lands.');
  check('Scourglass: an indestructible creature survives', onBf(t, 1, cre));
}
{ // Pernicious Deed: X = 2
  const mkAll = () => { const t = base(); return { t, lo: mk(t, 0, 'battlefield', SC('Lo', CRE, '', { cmc: 2, p: 1, t: 1 })), hi: mk(t, 1, 'battlefield', SC('Hi', CRE, '', { cmc: 3, p: 1, t: 1 })), art: mk(t, 1, 'battlefield', SC('Rock', ART, '', { cmc: 1 })), enc: mk(t, 0, 'battlefield', SC('Aura', ENC, '', { cmc: 2 })), land: mk(t, 0, 'battlefield', SC('Cave', LAND)), tok: mk(t, 1, 'battlefield', SC('Thing', 'Token Creature — Thing', '', { cmc: 0, p: 1, t: 1 })) }; };
  const { t, lo, hi, art, enc, land } = mkAll();
  run(t, 'Destroy each artifact, creature, and enchantment with mana value X or less.', { X: 2 });
  check('Pernicious Deed X=2: mana value 2 or less die (creature, artifact, enchantment)', !onBf(t, 0, lo) && !onBf(t, 1, art) && !onBf(t, 0, enc));
  check('Pernicious Deed X=2: mana value 3 and a land stay', onBf(t, 1, hi) && onBf(t, 0, land));
  const z = mkAll(); run(z.t, 'Destroy each artifact, creature, and enchantment with mana value X or less.', { X: 0 });
  check('Pernicious Deed X=0: only mana value 0 (the token) dies', !onBf(z.t, 1, z.tok) && onBf(z.t, 0, z.lo) && onBf(z.t, 0, z.enc));
}
{ // Hammer Mage: artifacts only
  const t = base(); const a1 = mk(t, 0, 'battlefield', SC('A1', ART, '', { cmc: 1 })), a3 = mk(t, 1, 'battlefield', SC('A3', ART, '', { cmc: 3 })), c1 = mk(t, 1, 'battlefield', SC('C1', CRE, '', { cmc: 1, p: 1, t: 1 }));
  run(t, 'Destroy all artifacts with mana value X or less.', { X: 2 });
  check('Hammer Mage X=2: the cheap artifact dies, the dear artifact and a creature stay', !onBf(t, 0, a1) && onBf(t, 1, a3) && onBf(t, 1, c1));
}
{ // Tranquil Grove: other enchantments only
  const t = base(); const grove = mk(t, 0, 'battlefield', SC('Tranquil Grove', ENC)), e1 = mk(t, 0, 'battlefield', SC('E1', ENC)), e2 = mk(t, 1, 'battlefield', SC('E2', 'Enchantment — Aura')), cr = mk(t, 1, 'battlefield', SC('Bear', CRE));
  run(t, 'Destroy all other enchantments.', { sourceId: grove.instanceId });
  check('Tranquil Grove: other enchantments die, itself and a creature stay', onBf(t, 0, grove) && !onBf(t, 0, e1) && !onBf(t, 1, e2) && onBf(t, 1, cr));
}
{ // Hurkyl's Recall: owned by the target player, even under another player's control
  const t = base(); const a1 = mk(t, 1, 'battlefield', SC('A1', ART)), a0 = mk(t, 0, 'battlefield', SC('A0', ART)), c1 = mk(t, 1, 'battlefield', SC('C1', CRE));
  const stolen = mk(t, 1, 'battlefield', SC('Stolen', ART)); t.P(1).deck.battlefield.splice(t.P(1).deck.battlefield.indexOf(stolen), 1); t.P(0).deck.battlefield.push(stolen); stolen.controllerId = t.P(0).playerId; stolen.ownerId = t.P(1).playerId;
  const mine = mk(t, 0, 'battlefield', SC('Mine', ART)); mine.controllerId = t.P(1).playerId; mine.ownerId = t.P(0).playerId; t.P(0).deck.battlefield.splice(t.P(0).deck.battlefield.indexOf(mine), 1); t.P(1).deck.battlefield.push(mine);
  const r = run(t, 'Return all artifacts target player owns to their hand.', { player0: t.P(1).playerId });
  check("Hurkyl's Recall: the target's artifacts return to their hand (also one you control)", inZone(t, 1, 'hand', a1) && inZone(t, 1, 'hand', stolen), `${t.P(1).deck.hand.length}`);
  check("Hurkyl's Recall: your own artifacts, the creature, and one of yours they control stay", onBf(t, 0, a0) && onBf(t, 1, c1) && t.P(1).deck.battlefield.some(c => c.instanceId === mine.instanceId));
  check("Hurkyl's Recall asks for a target player", r.requirements.length === 1 && r.requirements[0].kind === 'player');
}
{ // Denizen of the Deep: your OTHER creatures
  const t = base(); const me = mk(t, 0, 'battlefield', SC('Denizen', CRE)), a = mk(t, 0, 'battlefield', SC('A', CRE)), art = mk(t, 0, 'battlefield', SC('Rock', ART)), foe = mk(t, 1, 'battlefield', SC('Foe', CRE));
  run(t, "Return each other creature you control to its owner's hand.", { sourceId: me.instanceId });
  check('Denizen: your other creature returns, itself, an artifact and their creature stay', inZone(t, 0, 'hand', a) && onBf(t, 0, me) && onBf(t, 0, art) && onBf(t, 1, foe));
}
{ // Renet: only nonland permanents that entered this turn
  const t = base(); const me = mk(t, 0, 'battlefield', SC('Renet', CRE)), fresh = mk(t, 0, 'battlefield', SC('Fresh', CRE)), freshFoe = mk(t, 1, 'battlefield', SC('FreshFoe', ART)), landNew = mk(t, 0, 'battlefield', SC('Cave', LAND)), old = mk(t, 0, 'battlefield', SC('Old', CRE));
  for (const c of [me, fresh, freshFoe, landNew]) c.enteredTurn = t.game.turnNumber;
  run(t, "Return each other nonland permanent that entered this turn to its owner's hand.", { sourceId: me.instanceId });
  check('Renet: new nonland permanents of both players return', inZone(t, 0, 'hand', fresh) && inZone(t, 1, 'hand', freshFoe));
  check('Renet: itself, a new land and an old creature stay', onBf(t, 0, me) && onBf(t, 0, landNew) && onBf(t, 0, old));
}
{ // Blinding Light
  const t = base(); const w = mk(t, 0, 'battlefield', SC('White', CRE, '', { colors: ['W'] })), b = mk(t, 1, 'battlefield', SC('Black', CRE, '', { colors: ['B'] })), n = mk(t, 1, 'battlefield', SC('Golem', 'Artifact Creature — Golem')), wb = mk(t, 0, 'battlefield', SC('Orzhov', CRE, '', { colors: ['W', 'B'] })), land = mk(t, 0, 'battlefield', SC('Cave', LAND));
  run(t, 'Tap all nonwhite creatures.');
  const tapped = c => t.P(c.zoneOwner ?? (t.P(0).deck.battlefield.includes(c) ? 0 : 1)).deck.battlefield.find(x => x.instanceId === c.instanceId).tapped;
  check('Blinding Light: black and colourless creatures tapped', !!b.tapped && !!n.tapped);
  check('Blinding Light: white and white-black creatures and a land stay untapped', !w.tapped && !wb.tapped && !land.tapped);
}
{ // Early Harvest: target player's basic lands only
  const t = base(); const b1 = mk(t, 1, 'battlefield', SC('Forest', BASIC)), n1 = mk(t, 1, 'battlefield', SC('Cave', LAND)), b0 = mk(t, 0, 'battlefield', SC('Forest', BASIC));
  for (const c of [b1, n1, b0]) c.tapped = true;
  run(t, 'Target player untaps all basic lands they control.', { player0: t.P(1).playerId });
  check('Early Harvest: their basic land untaps, their nonbasic land and your land stay tapped', !b1.tapped && n1.tapped && b0.tapped);
}
{ // Jangling Automaton: the defending player's creatures, through the trigger bindings of a real attack event
  const t = base(); const me = mk(t, 0, 'battlefield', SC('Automaton', 'Artifact Creature — Construct')), mine = mk(t, 0, 'battlefield', SC('Mine', CRE)), foe = mk(t, 1, 'battlefield', SC('Foe', CRE)), land = mk(t, 1, 'battlefield', SC('Cave', LAND));
  for (const c of [me, mine, foe, land]) c.tapped = true;
  t.game.combatState = { attackers: [{ instanceId: me.instanceId, defenderId: t.P(1).playerId }] };
  const b = triggerBindings(t.game, { sourceId: me.instanceId, event: { type: 'attacks', sourceId: me.instanceId, controllerId: t.P(0).playerId, defenderId: t.P(1).playerId } });
  check('attack trigger binds defending player', b.defendingPlayer === t.P(1).playerId, String(b.defendingPlayer));
  run(t, 'Untap all creatures defending player controls.', b);
  check('Jangling Automaton: their creature untaps; yours and their land stay tapped', !foe.tapped && mine.tapped && me.tapped && land.tapped);
}
{ // Tectonic Instability: lands of the controller of the land that entered
  const t = base(); const inst = mk(t, 0, 'battlefield', SC('Tectonic Instability', ENC)), mine = mk(t, 0, 'battlefield', SC('Mine', LAND)), theirs = mk(t, 1, 'battlefield', SC('Theirs', LAND)), newLand = mk(t, 1, 'battlefield', SC('New', LAND)), cre = mk(t, 1, 'battlefield', SC('Bear', CRE));
  const b = triggerBindings(t.game, { sourceId: inst.instanceId, event: { type: 'enters-battlefield', sourceId: newLand.instanceId, controllerId: t.P(1).playerId, typeLine: LAND } });
  run(t, 'Tap all lands its controller controls.', b);
  check("Tectonic Instability: the entering land's controller's lands tap (not yours, not creatures)", theirs.tapped && newLand.tapped && !mine.tapped && !cre.tapped);
}
{ // Skyshroud Blessing
  const t = base(); const l = mk(t, 0, 'battlefield', SC('Cave', LAND)), l2 = mk(t, 1, 'battlefield', SC('Cave2', LAND)), c = mk(t, 1, 'battlefield', SC('Bear', CRE));
  run(t, 'All lands gain shroud until end of turn.');
  const has = x => (x.temporaryEffects || []).some(e => e.kind === 'keyword' && e.keyword === 'shroud');
  check('Skyshroud Blessing: every land gains shroud, a creature does not', has(l) && has(l2) && !has(c));
}

section('Create a Food token for each …');
{ // Bosco
  const t = base(); const bosco = mk(t, 0, 'battlefield', SC('Bosco, Just a Bear', 'Legendary Creature — Bear')), l2 = mk(t, 0, 'battlefield', SC('Hero', 'Legendary Creature — Human')), plain = mk(t, 0, 'battlefield', SC('Bear', CRE)), foeLeg = mk(t, 1, 'battlefield', SC('Foe', 'Legendary Creature — Elf'));
  const foods = () => t.P(0).deck.battlefield.filter(c => c.token && /Food/.test(definitionLine(t, c))).length;
  run(t, 'Create a Food token for each legendary creature you control.', { sourceId: bosco.instanceId });
  check('Bosco: two legendary creatures of yours (itself and Hero) make two Food tokens', foods() === 2, `${foods()}`);
}
{ // Arterial Alchemy: one Blood per opponent
  const t = base(); run(t, 'Create a Blood token for each opponent you have.');
  const n = t.P(0).deck.battlefield.filter(c => c.token && /Blood/.test(definitionLine(t, c))).length;
  check('Arterial Alchemy: one opponent, one Blood token', n === 1, `${n}`);
}
section('airbend');
{
  for (const s of ['Airbend up to one target creature.', 'Airbend another target creature.', 'Airbend target nonland permanent.', 'Airbend target creature you control.', 'airbend that creature.'])
    check(`supported: ${s}`, comp(s).supported, JSON.stringify(comp(s).unsupported));
  { const two = comp('Airbend up to two target creatures.');   // batch 75 (Whirlwind Technique): two targets, the second not the first
    check('two targets: read, the second differs from the first', two.supported && two.requirements.length === 2 && two.requirements[1].excludeBind === two.requirements[0].bind, JSON.stringify(two.requirements)); }
  check('"creature or spell" stays by hand', !comp('Airbend up to one other target creature or spell.').supported);
  const modes = (t, i, c) => castModes(t.game, t.P(i), c, t.game.cardDefinitions[c.definitionId]);
  // an opponent's creature airbent by you: its OWNER may cast it for {2}, you may not
  const t = base(); const foe = mk(t, 1, 'battlefield', SC('Foe Bear', CRE, '', { mana: '{3}{G}' }));
  const r = run(t, 'Airbend target nonland permanent.', { target0: foe.instanceId });
  const ex = t.P(1).deck.exile.find(c => c.instanceId === foe.instanceId);
  check('airbend: the creature is exiled (to its owner\'s exile)', !!ex && !onBf(t, 1, foe));
  check('airbend: the owner may cast it for {2} rather than {3}{G}', modes(t, 1, ex).some(m => m.id === 'normal' && m.cost === '{2}'), JSON.stringify(modes(t, 1, ex)));
  check('airbend: you (not the owner) may not cast it', !modes(t, 0, ex).some(m => m.id === 'normal'));
  t.game.turnNumber += 3;
  check('airbend: still castable on later turns', modes(t, 1, ex).some(m => m.id === 'normal' && m.cost === '{2}'));
  // your own creature: you can cast it
  const t2 = base(); const mine = mk(t2, 0, 'battlefield', SC('My Bear', CRE, '', { mana: '{1}{W}{W}' }));
  run(t2, 'Airbend target creature you control.', { target0: mine.instanceId });
  const ex2 = t2.P(0).deck.exile.find(c => c.instanceId === mine.instanceId);
  check('airbend: your own creature castable for {2}', !!ex2 && castModes(t2.game, t2.P(0), ex2, t2.game.cardDefinitions[ex2.definitionId]).some(m => m.id === 'normal' && m.cost === '{2}'));
  // up to one: no target chosen, nothing happens
  const t3 = base(); const stay = mk(t3, 1, 'battlefield', SC('Stays', CRE));
  run(t3, 'Airbend up to one target creature.');
  check('airbend up to one with no target: nothing is exiled', onBf(t3, 1, stay));
  // a token is exiled and gone
  const t4 = base(); const tok = mk(t4, 1, 'battlefield', SC('Spirit', 'Token Creature — Spirit')); tok.token = true;
  run(t4, 'Airbend target nonland permanent.', { target0: tok.instanceId });
  check('airbend a token: it is gone and cannot be cast', !onBf(t4, 1, tok) && !t4.P(1).deck.exile.some(c => c.instanceId === tok.instanceId && c.playPermission));
  // Monk Gyatso: "that creature" is the creature that became a target
  const t5 = base(); const gy = mk(t5, 0, 'battlefield', SC('Monk Gyatso', CRE)), tgt = mk(t5, 0, 'battlefield', SC('Targeted', CRE, '', { mana: '{2}{W}' }));
  const bnd = triggerBindings(t5.game, { sourceId: gy.instanceId, event: { type: 'becomes-target', sourceId: tgt.instanceId, controllerId: t5.P(0).playerId, byPlayerId: t5.P(1).playerId } });
  check('Gyatso: that creature binds the targeted creature', bnd.thatCard === tgt.instanceId, String(bnd.thatCard));
  run(t5, 'airbend that creature.', bnd, 'Monk Gyatso');
  check('Gyatso: the targeted creature is airbent, Gyatso stays', !onBf(t5, 0, tgt) && onBf(t5, 0, gy) && t5.P(0).deck.exile.some(c => c.instanceId === tgt.instanceId && c.playPermission?.altCost === '{2}'));
}
section('discover X');
{
  check('supported: discover X, where X is that spell\'s mana value', comp("Discover X, where X is that spell's mana value.").supported);
  check('supported: discover X, where X is its toughness', comp('discover X, where X is its toughness.').supported);
  check('"greatest power among them" stays by hand', !comp('discover X, where X is the greatest power among them.').supported);
  const t = base(); const ev = [];
  run(t, "Discover X, where X is that spell's mana value.", { eventManaValue: 5, onEvent: e => ev.push(e) });
  check('Monstrous Vortex: discover 5 for a mana value 5 spell', ev.some(e => e.type === 'special-request' && e.special === 'discover' && e.amount === 5 && e.playerId === t.P(0).playerId), JSON.stringify(ev));
  const t2 = base(); const ev2 = []; const egg = mk(t2, 0, 'battlefield', SC('Dinosaur Egg', 'Creature — Dinosaur Egg', '', { p: 1, t: 2 })); egg.counters = { '+1/+1': 1 };
  let dead = null; moveCard(t2.game, egg.instanceId, 'graveyard', { onEvent: e => { if (e.last && e.sourceId === egg.instanceId) dead = e; } });
  check('a creature that dies records its last toughness (2 + a +1/+1 counter = 3)', dead?.last?.toughness === 3, JSON.stringify(dead?.last));
  run(t2, 'discover X, where X is its toughness.', { eventLast: dead.last, onEvent: e => ev2.push(e) });
  check('Dinosaur Egg: discover 3', ev2.some(e => e.type === 'special-request' && e.special === 'discover' && e.amount === 3), JSON.stringify(ev2));
  const ev3 = []; run(base(), 'discover X, where X is its toughness.', { onEvent: e => ev3.push(e) });
  check('no known toughness: no discover', !ev3.some(e => e.type === 'special-request'));
}
section('Wild Beastmaster');
{
  check('supported: each other creature gets +X/+X where X is this creature\'s power', comp("each other creature you control gets +X/+X until end of turn, where X is this creature's power.", 'Wild Beastmaster').supported);
  const t = base(); const wb = mk(t, 0, 'battlefield', SC('Wild Beastmaster', CRE, '', { p: 3, t: 3 })), a = mk(t, 0, 'battlefield', SC('A', CRE, '', { p: 1, t: 1 })), art = mk(t, 0, 'battlefield', SC('Rock', ART)), foe = mk(t, 1, 'battlefield', SC('Foe', CRE, '', { p: 2, t: 2 }));
  run(t, "each other creature you control gets +X/+X until end of turn, where X is this creature's power.", { sourceId: wb.instanceId }, 'Wild Beastmaster');
  const pw = c => effectivePower(c, t.game.cardDefinitions[c.definitionId], t.game);
  check('your other creature gets +3/+3 (1 -> 4); the source and their creature are unchanged', pw(a) === 4 && pw(wb) === 3 && pw(foe) === 2, `${pw(a)} ${pw(wb)} ${pw(foe)}`);
}
function definitionLine(t, c) { const d = t.game.cardDefinitions[c.definitionId]; return `${d?.name || ''} ${d?.typeLine || ''}`; }

done();
