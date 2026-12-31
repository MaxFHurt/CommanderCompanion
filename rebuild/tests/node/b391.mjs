// Phase 14 batch 96, agent A: single cards (effects-b206A.js; conditional flash in effects-b177C.js). node tests/node/b391.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, changeControl } from '../../src/engine/effects.js';
import { queueTriggers, resolveTrigger } from '../../src/engine/triggers.js';
import { gatherRequirements } from '../../src/game/requirements.js';
import { goadersOf, validateBlockAssignments } from '../../src/engine/rules.js';
import { castModes } from '../../src/game/casting.js';
import { costTypeFitsB206A } from '../../src/engine/effects-b206A.js';
import { effectivePower } from '../../src/engine/combat.js';
import { selfFlashB177C, selfFlashKnownB177C } from '../../src/engine/effects-b177C.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: [], color_identity: [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.mv || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b391-def-${++uid}`;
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
const pid = (t, i) => t.P(i).playerId;
const comp = (text, name) => compileEffectText(text, { sourceName: name });
const zoneOf = (t, c) => { for (const p of t.game.players) for (const [z, l] of Object.entries(p.deck)) if (Array.isArray(l) && l.some(x => x.instanceId === c.instanceId)) return z; return null; };
const find = (t, c) => t.game.players.flatMap(p => p.deck.battlefield).find(x => x.instanceId === c.instanceId);
const bear = (t, i, n = 'Bear', x = {}) => mk(t, i, 'battlefield', SC(n, x.type || 'Creature — Bear', x.text || '', { p: x.p || '2', t: x.t || x.p || '2' }));
const top = (t, i, s) => { const lib = t.P(i).deck.remainingLibrary; const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); return c; };
/** gather the requirements (pick(req rows) answers each question) and apply */
function play(t, r, bindings = {}, pick = o => o[0]?.id, source = null, name = 'Test') {
  const b = { sourceId: source?.instanceId || null, ...bindings }, asked = [];
  gatherRequirements(t.game, { player: t.P(0), sourceName: name, source }, r.requirements, b, (key, make) => { const d = make(); asked.push(d); return !d.options?.length ? true : pick(d.options || []); });
  const notes = applyEffects(t.game, pid(t, 0), r.effects, b);
  return { notes, asked, bindings: b };
}
const sup = (label, r) => check(`supported: ${label}`, r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));

section('Themberchaud: X damage to each other non-flyer and each player');
{
  const t = base(), r = comp('he deals X damage to each other creature without flying and each player, where X is the number of Mountains you control.', 'Themberchaud'); sup('Themberchaud', r);
  const me = bear(t, 0, 'Themberchaud', { type: 'Legendary Creature — Dragon', p: '5' });
  mk(t, 0, 'battlefield', SC('Mountain', 'Basic Land — Mountain')); mk(t, 0, 'battlefield', SC('Mountain', 'Basic Land — Mountain'));
  const b = bear(t, 1, 'Ogre', { p: '2' }), f = bear(t, 1, 'Drake', { text: 'Flying' });
  const l0 = t.P(0).life, l1 = t.P(1).life;
  applyEffects(t.game, pid(t, 0), r.effects, { sourceId: me.instanceId });
  check('2 to each player', t.P(0).life === l0 - 2 && t.P(1).life === l1 - 2, `${l0}->${t.P(0).life} ${l1}->${t.P(1).life}`);
  check('the other ground creature took 2', find(t, b)?.damageMarked === 2 || zoneOf(t, b) === 'graveyard');
  check('not itself, not the flyer', !find(t, me)?.damageMarked && !find(t, f)?.damageMarked);
}

section('Vislor Turlough: give control, goaded while they control it');
{
  const t = base(), r = comp("you may have an opponent gain control of it. If you do, it's goaded for as long as they control it.", 'Vislor Turlough'); sup('Vislor', r);
  const me = bear(t, 0, 'Vislor Turlough');
  play(t, r, {}, o => o[0]?.id ?? true, me);
  const card = find(t, me);
  check('the opponent controls it', card.controllerId === pid(t, 1), card.controllerId);
  check('goaded by me', goadersOf(t.game, card, pid(t, 1)).has(pid(t, 0)));
  changeControl(t.game, me.instanceId, pid(t, 0));
  check('no longer goaded once they lose control', goadersOf(t.game, find(t, me), pid(t, 0)).size === 0);
  changeControl(t.game, me.instanceId, pid(t, 1));
  check('and it does not come back', goadersOf(t.game, find(t, me), pid(t, 1)).size === 0);
}

section('Full Steam Ahead');
{
  const t = base(), r = comp("Until end of turn, each creature you control gets +2/+2 and gains trample and \"This creature can't be blocked by more than one creature.\"", 'Full Steam Ahead'); sup('Full Steam Ahead', r);
  const a = bear(t, 0), x = bear(t, 1, 'X'), y = bear(t, 1, 'Y');
  play(t, r);
  const card = find(t, a);
  check('+2/+2', effectivePower(card, t.game.cardDefinitions[card.definitionId], t.game) === 4);
  t.game.combatState = { attackers: [{ instanceId: a.instanceId, defenderId: pid(t, 1) }], blocks: {} };
  const two = validateBlockAssignments({ game: t.game, defender: t.P(1), assignments: [{ blockerId: x.instanceId, attackerId: a.instanceId }, { blockerId: y.instanceId, attackerId: a.instanceId }] });
  check('two blockers refused', !two.legal && two.reasons.some(s => /more than one/.test(s)), JSON.stringify(two));
  const one = validateBlockAssignments({ game: t.game, defender: t.P(1), assignments: [{ blockerId: x.instanceId, attackerId: a.instanceId }] });
  check('one blocker fine', one.legal, JSON.stringify(one));
}

section('Grasping Tentacles');
{
  const t = base(), r = comp("Target opponent mills eight cards. You may put an artifact card from that player's graveyard onto the battlefield under your control.", 'Grasping Tentacles'); sup('Grasping Tentacles', r);
  const ring = top(t, 1, SC('Ring', 'Artifact')), old = mk(t, 1, 'graveyard', SC('Rock', 'Artifact')), mine = mk(t, 0, 'graveyard', SC('Mine', 'Artifact'));
  const g0 = t.P(1).deck.graveyard.length;
  const res = play(t, r, {}, o => (o.find(x => x.instanceId === ring.instanceId) || o[0]).id);
  const pick = res.asked.find(d => d.options.some(o => o.instanceId === ring.instanceId));
  check('offers their graveyard and the eight to be milled, not mine', pick && pick.options.some(o => o.instanceId === old.instanceId) && !pick.options.some(o => o.instanceId === mine.instanceId), JSON.stringify(res.asked.map(d => d.options.length)));
  check('milled eight, one taken', t.P(1).deck.graveyard.length === g0 + 7);
  check('the artifact is mine now', t.P(0).deck.battlefield.some(c => c.instanceId === ring.instanceId));
}

section('Author of Shadows');
{
  const t = base(), r = comp("exile all opponents' graveyards. Choose a nonland card exiled this way. You may cast that card for as long as it remains exiled, and you may spend mana as though it were mana of any color to cast that spell.", 'Author of Shadows'); sup('Author', r);
  const bolt = mk(t, 1, 'graveyard', SC('Bolt', 'Instant', '', { cost: '{R}' })), land = mk(t, 1, 'graveyard', SC('Wastes', 'Land')), other = mk(t, 1, 'graveyard', SC('Shock', 'Instant')), mine = mk(t, 0, 'graveyard', SC('Own', 'Instant'));
  const res = play(t, r, {}, o => (o.find(x => x.instanceId === bolt.instanceId) || o[0]).id);
  check('lands are not offered', !res.asked[0].options.some(o => o.instanceId === land.instanceId || o.instanceId === mine.instanceId));
  check("opponent's graveyard exiled, mine kept", t.P(1).deck.graveyard.length === 0 && zoneOf(t, mine) === 'graveyard');
  const c = t.P(1).deck.exile.find(x => x.instanceId === bolt.instanceId);
  check('permission on the chosen card only', c?.playPermission?.playerId === pid(t, 0) && c.playPermission.anyMana && !t.P(1).deck.exile.find(x => x.instanceId === other.instanceId).playPermission);
}

section('Oko: all creature types; Shore Leave Planet: copy');
{
  const t = base(), r = comp('Up to one target creature gains all creature types.', 'Oko, Lorwyn Liege'); sup('Oko', r);
  const a = bear(t, 0);
  play(t, r, {}, () => a.instanceId);
  check('has changeling', find(t, a).temporaryEffects.some(e => e.keyword === 'Changeling' && !e.expires));
  const s = comp("This land becomes a copy of target creature you control until end of turn, except it isn't legendary and it's a Robot artifact in addition to its other types.", 'Shore Leave Planet'); sup('Shore Leave Planet', s);
  const t2 = base(), land = mk(t2, 0, 'battlefield', SC('Shore Leave Planet', 'Land — Planet')), boss = bear(t2, 0, 'Boss', { type: 'Legendary Creature — Bear', p: '4' });
  play(t2, s, {}, () => boss.instanceId, land, 'Shore Leave Planet');
  const d = find(t2, land).copyDef;
  check('copies, not legendary, Robot artifact', d?.name === 'Boss' && !/Legendary/.test(d.typeLine) && /Artifact Creature — Bear Robot/.test(d.typeLine) && find(t2, land).copyUntilTurn === t2.game.turnNumber, d?.typeLine);
}

section('Cryptoplasm and Dimir Doppelganger keep their ability');
{
  const txt = 'At the beginning of your upkeep, you may have this creature become a copy of another target creature, except it has this ability.';
  const t = base(), plasm = mk(t, 0, 'battlefield', SC('Cryptoplasm', 'Creature — Shapeshifter', txt, { p: '2', t: '2' })), big = bear(t, 1, 'Big', { p: '6' });
  const fired = queueTriggers(t.game, { type: 'upkeep', playerId: pid(t, 0), controllerId: pid(t, 0) });
  check('trigger fires', fired.length === 1 && fired[0].compiled.supported, JSON.stringify(fired[0]?.compiled));
  play(t, fired[0].compiled, {}, () => big.instanceId, plasm, 'Cryptoplasm');
  const d = find(t, plasm).copyDef;
  check('copy of Big, lasting, with the ability', d?.name === 'Big' && /except it has this ability/.test(d.oracleText) && !find(t, plasm).copyUntilTurn);
  const again = queueTriggers(t.game, { type: 'upkeep', playerId: pid(t, 0), controllerId: pid(t, 0) });
  check('it triggers again as the copy', again.length === 1 && again[0].compiled.supported);

  const a = comp('Exile target creature card from a graveyard. This creature becomes a copy of that card, except it has this ability.', 'Dimir Doppelganger'); sup('Dimir Doppelganger', a);
  const t2 = base(), dim = mk(t2, 0, 'battlefield', SC('Dimir Doppelganger', 'Creature — Shapeshifter', '', { p: '0', t: '2' })), dead = mk(t2, 1, 'graveyard', SC('Dead', 'Creature — Zombie', 'Flying', { p: '3', t: '3' }));
  play(t2, a, {}, () => dead.instanceId, dim, 'Dimir Doppelganger');
  check('card exiled, copy with ability', zoneOf(t2, dead) === 'exile' && find(t2, dim).copyDef?.name === 'Dead' && /Flying\n\{1\}\{U\}\{B\}: Exile/.test(find(t2, dim).copyDef.oracleText));
}

section('Mirror-Style Master');
{
  const t = base(), r = comp("for each attacking modified creature you control, create a tapped and attacking token that's a copy of that creature. Exile those tokens at end of combat.", 'Mirror-Style Master'); sup('Mirror-Style Master', r);
  const a = bear(t, 0, 'Modded'), b = bear(t, 0, 'Plain'), idle = bear(t, 0, 'Idle');
  find(t, a).counters = { '+1/+1': 1 }; find(t, idle).counters = { '+1/+1': 1 };
  t.game.combatState = { attackers: [a, b].map(x => ({ instanceId: x.instanceId, defenderId: pid(t, 1) })), blocks: {} };
  play(t, r);
  const toks = t.P(0).deck.battlefield.filter(c => c.token);
  check('one token, of the modified attacker', toks.length === 1 && (toks[0].copyDef?.name || t.game.cardDefinitions[toks[0].definitionId]?.name) === 'Modded', JSON.stringify(toks.map(x => t.game.cardDefinitions[x.definitionId]?.name)));
  check('tapped and attacking', toks[0]?.tapped && t.game.combatState.attackers.some(x => x.instanceId === toks[0].instanceId));
  check('exiled at end of combat (delayed)', (t.game.delayedTriggers || []).length === 1, String((t.game.delayedTriggers || []).length));
  const fired = queueTriggers(t.game, { type: 'end-combat', playerId: pid(t, 0), controllerId: pid(t, 0) });
  for (const f of fired) resolveTrigger(t.game, f);
  check('the token is gone', !t.P(0).deck.battlefield.some(c => c.token));
}

section('Rescue from the Underworld');
{
  const t = base(), r = comp('Choose target creature card in your graveyard. Return that card and the sacrificed card to the battlefield under your control at the beginning of your next upkeep. Exile Rescue from the Underworld.', 'Rescue from the Underworld'); sup('Rescue', r);
  const old = mk(t, 0, 'graveyard', SC('Old', 'Creature — Bear', '', { p: '2', t: '2' })), sac = mk(t, 0, 'graveyard', SC('Sacked', 'Creature — Bear', '', { p: '1', t: '1' }));
  const spell = mk(t, 0, 'graveyard', SC('Rescue from the Underworld', 'Instant'));
  play(t, r, { sacrificedId: sac.instanceId }, () => old.instanceId, spell, 'Rescue from the Underworld');
  check('nothing yet', zoneOf(t, old) === 'graveyard' && zoneOf(t, sac) === 'graveyard');
  t.game.turnNumber += 2;
  const fired = queueTriggers(t.game, { type: 'upkeep', playerId: pid(t, 0), controllerId: pid(t, 0) });
  for (const f of fired) resolveTrigger(t.game, f);
  check('both return at your upkeep', zoneOf(t, old) === 'battlefield' && zoneOf(t, sac) === 'battlefield', `${zoneOf(t, old)} ${zoneOf(t, sac)}`);
}

section('The Borg Queen: assimilate');
{
  const t = base(), r = comp('target opponent exiles cards from the top of their library until they exile a creature card. Assimilate that card. They put the rest on the bottom in a random order.', 'The Borg Queen'); sup('Borg Queen', r);
  const cr = top(t, 1, SC('Drone', 'Creature — Elf', '', { p: '2', t: '2' })), miss = top(t, 1, SC('Sorc', 'Sorcery'));
  const n0 = t.P(1).deck.remainingLibrary.length;
  play(t, r);
  const c = find(t, cr);
  check('under my control', c && c.controllerId === pid(t, 0) && t.P(0).deck.battlefield.includes(c));
  check('+1/+1 counter, artifact Borg only', c.counters['+1/+1'] === 1 && c.temporaryEffects.some(e => e.kind === 'animate' && e.subtypes?.[0] === 'Borg' && e.replaceSubtypes), JSON.stringify(c.temporaryEffects));
  check('the rest is on the bottom', t.P(1).deck.remainingLibrary.length === n0 - 1 && t.P(1).deck.remainingLibrary.at(-1).instanceId === miss.instanceId);
}

section('Fatal Grudge, Malik: each picks, then sacrifices');
{
  const txt = 'Each opponent chooses a permanent they control that shares a card type with the sacrificed permanent and sacrifices it. Draw a card.';
  const r = comp(txt, 'Fatal Grudge'); sup('Fatal Grudge', r);
  const t = base(), art = mk(t, 1, 'battlefield', SC('Rock', 'Artifact')), art2 = mk(t, 1, 'battlefield', SC('Rock2', 'Artifact')), cr = bear(t, 1, 'Ogre');
  const h0 = t.P(0).deck.hand.length;
  const res = play(t, r, { sacrificedTypeLine: 'Legendary Artifact' }, () => art2.instanceId);
  check('only artifacts offered, to the opponent', res.asked[0].playerId === pid(t, 1) && res.asked[0].options.length === 2);
  check('that one is sacrificed, card drawn', zoneOf(t, art2) === 'graveyard' && zoneOf(t, art) === 'battlefield' && zoneOf(t, cr) === 'battlefield' && t.P(0).deck.hand.length === h0 + 1);
  check('a nonland permanent cost fits an artifact, not a land', costTypeFitsB206A('Artifact', 'nonland permanent') && !costTypeFitsB206A('Land — Forest', 'nonland permanent'));

  const m = comp('you and target opponent each secretly choose a creature that player controls. Then those choices are revealed, and that player sacrifices those creatures.', 'Malik, Grim Manipulator'); sup('Malik', m);
  const t2 = base(), a = bear(t2, 1, 'A'), b = bear(t2, 1, 'B'), c = bear(t2, 1, 'C'), mine = bear(t2, 0, 'Mine');
  let n = 0;
  const res2 = play(t2, m, {}, o => (o.some(x => x.id === pid(t2, 1)) ? pid(t2, 1) : [a, b][n++ % 2].instanceId));
  const picks = res2.asked.filter(d => d.private);
  check('me and them are asked, secretly', picks.length === 2 && picks[0].playerId === pid(t2, 0) && picks[1].playerId === pid(t2, 1), JSON.stringify(res2.asked.map(d => [d.playerId, d.private])));
  check('both chosen are sacrificed', zoneOf(t2, a) === 'graveyard' && zoneOf(t2, b) === 'graveyard' && zoneOf(t2, c) === 'battlefield' && zoneOf(t2, mine) === 'battlefield');
}

section('Supper for Spiders');
{
  const r = comp('Put onto the battlefield under your control all creature cards in your opponents\' graveyards that were put there from the battlefield this turn. They are Food artifacts with "{2}, {T}, Sacrifice this artifact: You gain 3 life." (They lose all other types and subtypes.)', 'Supper for Spiders'); sup('Supper', r);
  const t = base(), died = bear(t, 1, 'Died'), old = mk(t, 1, 'graveyard', SC('Old', 'Creature — Bear', '', { p: '2', t: '2' }));
  moveCard(t.game, died.instanceId, 'graveyard');
  play(t, r);
  const c = find(t, died);
  check('returns under my control as a Food artifact with the ability', c && c.controllerId === pid(t, 0) && c.copyDef?.typeLine === 'Artifact — Food' && /You gain 3 life/.test(c.copyDef.oracleText));
  check('an older graveyard card stays', zoneOf(t, old) === 'graveyard');
  moveCard(t.game, died.instanceId, 'graveyard');
  check('back to itself once it leaves', !t.P(1).deck.graveyard.find(x => x.instanceId === died.instanceId)?.copyDef);
}

section('Songcrafter Mage');
{
  const r = comp('target instant or sorcery card in your graveyard gains harmonize until end of turn. Its harmonize cost is equal to its mana cost.', 'Songcrafter Mage'); sup('Songcrafter', r);
  const t = base(), bolt = mk(t, 0, 'graveyard', SC('Bolt', 'Instant', 'Draw a card.', { cost: '{R}' }));
  const modes = () => { const card = t.P(0).deck.graveyard.find(x => x.instanceId === bolt.instanceId); return castModes(t.game, t.P(0), card, t.game.cardDefinitions[card.definitionId]); };
  check('not castable before', !modes().some(x => x.id === 'harmonize'));
  play(t, r, {}, () => bolt.instanceId);
  check('harmonize at its mana cost, exiled after', modes().some(x => x.id === 'harmonize' && x.cost === '{R}' && x.exileAfter), JSON.stringify(modes()));
  t.game.turnNumber += 1;
  check('gone next turn', !modes().some(x => x.id === 'harmonize'));
}

section('conditional flash: Molten Exhale and Take for a Ride');
{
  const exhale = scryfallToDefinition(SC('Molten Exhale', 'Sorcery', 'You may cast this spell as though it had flash if you behold a Dragon as an additional cost to cast it. (x)\nMolten Exhale deals 4 damage to target creature or planeswalker.'));
  const ride = scryfallToDefinition(SC('Take for a Ride', 'Sorcery', "Take for a Ride has flash as long as you've committed a crime this turn.\nGain control of target creature until end of turn. Untap that creature. It gains haste until end of turn."));
  const t = base();
  check('both lines known', selfFlashKnownB177C(exhale.oracleText) && selfFlashKnownB177C(ride.oracleText));
  check('no Dragon: no flash', selfFlashB177C(t.game, t.P(0), exhale) === false);
  mk(t, 0, 'hand', SC('Wyrm', 'Creature — Dragon', '', { p: '4', t: '4' }));
  check('Dragon card in hand: flash', selfFlashB177C(t.game, t.P(0), exhale) === true);
  check('no crime: no flash', selfFlashB177C(t.game, t.P(0), ride) === false);
  queueTriggers(t.game, { type: 'crime', playerId: pid(t, 0), controllerId: pid(t, 0) });
  check('after a crime: flash', selfFlashB177C(t.game, t.P(0), ride) === true);
  sup('Molten Exhale spell', comp(exhale.oracleText.replace(/\([^)]*\)/g, ''), 'Molten Exhale'));
}
done();
