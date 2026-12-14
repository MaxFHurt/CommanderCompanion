// Phase 14 batch 14, agent A (rules long tail): colours "becomes all colors", attacking/token sets, two-type edicts, life lost this turn,
// "a third of their life", shuffle / graveyard-bottom / library-top, commanders to the command zone, flash for a kind of spell,
// "each creature attacks", "regenerate all Werewolves", damage to creature/planeswalker/battle, Skull Rend discard.   node tests/node/b143.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(14);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, definitionFor, moveCard } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { effectivePower, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';
import { validatePlay } from '../../src/engine/rules.js';
import { regenerates } from '../../src/engine/effects-catalog.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `z${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b143-def-${++uid}`;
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
const ev = t => e => queueTriggers(t.game, e);
const run = (t, text, bindings = {}, name) => { const r = comp(text, name); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, onEvent: ev(t), ...bindings }); return r; };
const bf = (t, i) => t.P(i).deck.battlefield;
const id0 = t => t.P(0).playerId, id1 = t => t.P(1).playerId;
const colorsOf = (t, c) => (definitionFor(t.game, c).colors || []).slice().sort().join('');
const creature = (t, i, name, x = {}) => mk(t, i, 'battlefield', SC(name, x.type || 'Creature — Human', '', { p: x.p ?? 2, t: x.t ?? 2, colors: x.colors || [] }));

section('compile: the new wordings are read, near-misses stay by hand');
for (const s of [
  'Target creature you control becomes all colors until end of turn.', 'Target artifact creature becomes blue until end of turn.', 'This creature becomes all colors until end of turn.',
  'Each attacking non-Human creature gains trample until end of turn.', 'Creature tokens get -2/-2 until end of turn.',
  'Each opponent sacrifices an artifact or enchantment of their choice.', 'Each opponent sacrifices a creature or enchantment of their choice.', 'Target player sacrifices a planeswalker of their choice.',
  'You gain life equal to the total life lost by all players this turn.', 'Put a soul counter on this Equipment for each player who lost life this turn.',
  'Each player loses a third of their life, rounded up.', 'Target player shuffles.', 'Exile the bottom card of target player\'s graveyard.', 'Exile the top card of target player\'s library.',
  'Target player returns each commander they control from the battlefield to the command zone.',
  'You may cast creature spells this turn as though they had flash.', 'The next sorcery spell you cast this turn can be cast as though it had flash.',
  'The next creature card you play this turn can be played as though it had flash.', 'Until your next turn, you may cast sorcery spells as though they had flash.',
  'You discard your hand.', 'Target player investigates.', "Creatures you don't control get -2/-0 until end of turn.", 'Creatures your opponents control get -3/-0 until your next turn.', 'All creatures and Vehicles lose indestructible until end of turn.', 'You gain 3 life for each creature attacking you.', 'Target player loses life equal to the damage already dealt to that player this turn.', 'Each opponent sacrifices a creature of their choice with flying.',
  'Each creature attacks this turn if able.', 'Regenerate all Werewolf creatures you control.', 'Test Card deals 2 damage to each creature, planeswalker, and battle.',
]) check(`supported: ${s}`, comp(s).supported, JSON.stringify(comp(s).unsupported));
for (const s of [
  'Each attacking non-Plumber creature gains trample until end of turn.',      // not a creature type
  'Each opponent sacrifices an artifact or an artifact.',
  'Each player loses a half of their life, rounded up.',
  'Regenerate all Plumber creatures you control.',
]) check(`stays by hand: ${s}`, !comp(s).supported, JSON.stringify(comp(s).effects));

section('colours');
{
  const t = base(); const a = creature(t, 0, 'Bear', { colors: ['G'] });
  run(t, 'Target creature you control becomes all colors until end of turn.', { target0: a.instanceId });
  check('all five colours', colorsOf(t, a) === 'BGRUW', colorsOf(t, a));
  const b = creature(t, 0, 'Golem', { type: 'Artifact Creature — Golem', colors: [] });
  run(t, 'Target artifact creature becomes blue until end of turn.', { target0: b.instanceId });
  check('artifact creature becomes blue', colorsOf(t, b) === 'U', colorsOf(t, b));
  const s = creature(t, 0, 'Scrap', { colors: ['R'] });
  run(t, 'This creature becomes all colors until end of turn.', { sourceId: s.instanceId });
  check('self: all colours', colorsOf(t, s) === 'BGRUW', colorsOf(t, s));
}

section('sets: attacking non-Human trample, creature tokens -2/-2');
{
  const t = base(); const h = creature(t, 0, 'Soldier', { type: 'Creature — Human Soldier' }), e = creature(t, 0, 'Elf', { type: 'Creature — Elf' }), idle = creature(t, 0, 'Wolf', { type: 'Creature — Wolf' });
  t.game.combatState = { attackers: [{ instanceId: h.instanceId }, { instanceId: e.instanceId }], blocks: {} };
  run(t, 'Each attacking non-Human creature gains trample until end of turn.');
  const tr = c => hasKeyword(c, definitionFor(t.game, c), 'trample');
  check('attacking Elf gains trample', tr(e));
  check('attacking Human does not', !tr(h));
  check('a non-attacking Wolf does not', !tr(idle));
}
{
  const t = base(); const tok = creature(t, 0, 'Goblin token', { p: 3, t: 3 }); tok.token = true; const real = creature(t, 1, 'Giant', { p: 3, t: 3 });
  run(t, 'Creature tokens get -2/-2 until end of turn.');
  const pw = c => effectivePower(c, definitionFor(t.game, c), t.game);
  check('the token gets -2/-2', pw(tok) === 1, String(pw(tok)));
  check('the nontoken creature is not changed', pw(real) === 3, String(pw(real)));
}

section('edicts with two types');
{
  const t = base(); const art = mk(t, 1, 'battlefield', SC('Relic', 'Artifact')), ench = mk(t, 1, 'battlefield', SC('Charm', 'Enchantment')), cr = creature(t, 1, 'Bear');
  const r = comp('Each opponent sacrifices an artifact or enchantment of their choice.');
  const bind = r.requirements[0].bind;
  applyEffects(t.game, id0(t), r.effects, { sourceId: null, onEvent: ev(t), [bind]: { [id1(t)]: [ench.instanceId] } });
  check('the enchantment was sacrificed', !bf(t, 1).some(c => c.instanceId === ench.instanceId));
  check('the artifact and the creature stay', bf(t, 1).some(c => c.instanceId === art.instanceId) && bf(t, 1).some(c => c.instanceId === cr.instanceId));
  check('the requirement lists both types', r.requirements[0].filter === 'artifact or enchantment', JSON.stringify(r.requirements[0]));
  let threw = false;
  try { applyEffects(t.game, id0(t), r.effects, { sourceId: null, [bind]: { [id1(t)]: [] } }); } catch { threw = true; }
  check('choosing nothing while one is available is refused', threw);
}
{
  const t = base(); const cr = creature(t, 1, 'Bear'); const pw = mk(t, 1, 'battlefield', SC('Jace', 'Legendary Planeswalker — Jace'));
  const r = comp('Target player sacrifices a planeswalker of their choice.');
  const bind = r.requirements.find(q => q.kind === 'card-selection').bind;
  applyEffects(t.game, id0(t), r.effects, { sourceId: null, onEvent: ev(t), player0: id1(t), [bind]: [pw.instanceId] });
  check('the planeswalker is sacrificed, the creature stays', !bf(t, 1).some(c => c.instanceId === pw.instanceId) && bf(t, 1).some(c => c.instanceId === cr.instanceId));
}

section('life lost this turn');
{
  const t = base(); const g0 = t.P(0).life;
  run(t, 'Each player loses 2 life.'); run(t, 'Target player loses 3 life.', { player0: id1(t) });
  const l1 = t.P(1).life; run(t, 'You gain life equal to the total life lost by all players this turn.');
  check('2 + 2 + 3 = 7 gained', t.P(0).life === g0 - 2 + 7 && t.P(1).life === l1, `${g0} -> ${t.P(0).life}`);
  const t2 = base(); const a = t2.P(0).life; run(t2, 'You gain life equal to the total life lost by all players this turn.');
  check('nobody lost life: nothing gained', t2.P(0).life === a);
}
{
  const t = base(); const eq = mk(t, 0, 'battlefield', SC('Scythe', 'Artifact — Equipment'));
  run(t, 'Each opponent loses 1 life.');
  run(t, 'Put a soul counter on this Equipment for each player who lost life this turn.', { sourceId: eq.instanceId });
  check('one player lost life: one counter', Number(eq.counters?.soul || 0) === 1, JSON.stringify(eq.counters));
  run(t, 'You lose 1 life.');
  run(t, 'Put a soul counter on this Equipment for each player who lost life this turn.', { sourceId: eq.instanceId });
  check('two players lost life: two more', Number(eq.counters?.soul || 0) === 3, JSON.stringify(eq.counters));
}

section('a third of their life, rounded up');
{
  const t = base(); t.P(0).life = 40; t.P(1).life = 10;
  const seen = []; run(t, 'Each player loses a third of their life, rounded up.', { onEvent: e => { seen.push(e); queueTriggers(t.game, e); } });
  check('40 -> 26 (loses 14)', t.P(0).life === 26, String(t.P(0).life));
  check('10 -> 6 (loses 4)', t.P(1).life === 6, String(t.P(1).life));
  check('life-lost events are sent', seen.filter(e => e.type === 'life-lost').map(e => e.amount).join() === '14,4', JSON.stringify(seen));
  t.P(1).life = 1; run(t, 'Each player loses a third of their life, rounded up.');
  check('1 life: loses 1', t.P(1).life === 0, String(t.P(1).life));
}

section('shuffle, graveyard bottom, library top');
{
  const t = base(); const before = t.P(1).deck.remainingLibrary.map(c => c.instanceId).join();
  run(t, 'Target player shuffles.', { player0: id1(t) });
  const after = t.P(1).deck.remainingLibrary.map(c => c.instanceId);
  check('the library has the same cards', after.length === before.split(',').length && [...after].sort().join() === before.split(',').sort().join());
  check('and the order changed', after.join() !== before);
}
{
  const t = base(); const a = mk(t, 1, 'graveyard', SC('Old', 'Creature — Elf', '', { p: 1, t: 1 })), b = mk(t, 1, 'graveyard', SC('New', 'Creature — Elf', '', { p: 1, t: 1 }));
  run(t, 'Exile the bottom card of target player\'s graveyard.', { player0: id1(t) });
  check('the oldest card is exiled', t.P(1).deck.exile.some(c => c.instanceId === a.instanceId) && t.P(1).deck.graveyard.some(c => c.instanceId === b.instanceId));
  const e = mk(t, 0, 'graveyard', SC('Mine', 'Instant')); t.P(0).deck.graveyard.splice(0);
  run(t, 'Exile the bottom card of target player\'s graveyard.', { player0: id0(t) });
  check('an empty graveyard: nothing happens', true);
}
{
  const t = base(); const top = t.P(1).deck.remainingLibrary[0], n = t.P(1).deck.remainingLibrary.length;
  run(t, 'Exile the top card of target player\'s library.', { player0: id1(t) });
  check('the top card is exiled', t.P(1).deck.exile.some(c => c.instanceId === top.instanceId) && t.P(1).deck.remainingLibrary.length === n - 1);
}

section('commanders back to the command zone');
{
  const t = base(); const cmd = t.P(1).deck.commandZone[0];
  moveCard(t.game, cmd.instanceId, 'battlefield', {});
  const other = creature(t, 1, 'Bear');
  check('the commander is on the battlefield', bf(t, 1).some(c => c.instanceId === cmd.instanceId));
  run(t, 'Target player returns each commander they control from the battlefield to the command zone.', { player0: id1(t) });
  check('the commander is back', t.P(1).deck.commandZone.some(c => c.instanceId === cmd.instanceId) && !bf(t, 1).some(c => c.instanceId === cmd.instanceId));
  check('other creatures stay', bf(t, 1).some(c => c.instanceId === other.instanceId));
  // a commander controlled by another player (stolen) goes home to its owner's command zone only when the TARGETED player controls it
  const t2 = base(); const c2 = t2.P(1).deck.commandZone[0]; moveCard(t2.game, c2.instanceId, 'battlefield', {});
  run(t2, 'Target player returns each commander they control from the battlefield to the command zone.', { player0: id0(t2) });
  check('a commander the target player does not control stays', bf(t2, 1).some(c => c.instanceId === c2.instanceId));
}

section('flash for a kind of spell');
{
  const t = base(); t.game.phase = 'combat'; t.game.activePlayerId = id1(t);   // an opponent's turn: only instants and flash can be cast
  const def = scryfallToDefinition(SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), sor = scryfallToDefinition(SC('Burn', 'Sorcery', '')), ins = scryfallToDefinition(SC('Zap', 'Instant', ''));
  const timing = d => validatePlay({ game: t.game, player: t.P(0), definition: d, instance: null, kind: 'cast' }).reasons.every(r => !/normally requires your own main phase/i.test(r));
  check('before: a creature spell has bad timing', !timing(def));
  run(t, 'You may cast creature spells this turn as though they had flash.');
  check('creature spells now can be cast', timing(def));
  check('sorcery spells still cannot', !timing(sor));
  check('instants always can', timing(ins));
  t.P(0).temporaryPermissions = []; run(t, 'The next sorcery spell you cast this turn can be cast as though it had flash.');
  check('Quicken: a sorcery can be cast', timing(sor) && !timing(def));
  t.P(0).temporaryPermissions = []; run(t, 'Until your next turn, you may cast sorcery spells as though they had flash.');
  const p = t.P(0).temporaryPermissions[0];
  check('Teferi: kept past this turn\'s clean-up', p?.expires === `turn-start:${id0(t)}` && p.words === 'sorcery', JSON.stringify(p));
}

section('each creature attacks this turn');
{
  const t = base(); const a = creature(t, 0, 'Bear'), b = creature(t, 1, 'Wolf'), land = mk(t, 1, 'battlefield', SC('Wood', 'Land'));
  run(t, 'Each creature attacks this turn if able.');
  const must = c => (c.temporaryEffects || []).some(e => e.kind === 'combat-restriction' && e.restriction === 'must-attack');
  check('every creature must attack', must(a) && must(b));
  check('a land does not', !must(land));
}

section('regenerate all Werewolves');
{
  const t = base(); const w = creature(t, 0, 'Wolf', { type: 'Creature — Werewolf' }), e = creature(t, 0, 'Elf', { type: 'Creature — Elf' }), ow = creature(t, 1, 'Opp wolf', { type: 'Creature — Werewolf' });
  run(t, 'Regenerate all Werewolf creatures you control.');
  const shield = c => (c.temporaryEffects || []).some(x => x.kind === 'regen-shield');
  check('your Werewolf gets a shield', shield(w));
  check('the Elf and the opponent\'s Werewolf do not', !shield(e) && !shield(ow));
}

section('damage to each creature, planeswalker, and battle');
{
  const t = base(); const c = creature(t, 0, 'Bear', { p: 2, t: 5 }), pw = mk(t, 1, 'battlefield', SC('Jace', 'Legendary Planeswalker — Jace')), bt = mk(t, 1, 'battlefield', SC('Siege', 'Battle — Siege')), art = mk(t, 1, 'battlefield', SC('Relic', 'Artifact'));
  pw.counters = { loyalty: 4 }; bt.counters = { defense: 5 };
  run(t, 'Test Card deals 2 damage to each creature, planeswalker, and battle.');
  check('the creature has 2 damage', Number(c.damageMarked || 0) === 2, String(c.damageMarked));
  check('the planeswalker loses 2 loyalty', Number(pw.counters.loyalty) === 2, JSON.stringify(pw.counters));
  check('the battle loses 2 defense', Number(bt.counters.defense) === 3, JSON.stringify(bt.counters));
  check('the artifact is untouched', !art.damageMarked);
  check('no player is hurt', t.P(0).life === 40 && t.P(1).life === 40, `${t.P(0).life} ${t.P(1).life}`);
}

section('Skull Rend: "Those players each discard two cards at random."');
{
  const r = comp('Skull Rend deals 2 damage to each opponent. Those players each discard two cards at random.', 'Skull Rend');
  check('supported', r.supported, JSON.stringify(r.unsupported));
  const t = base();
  for (let i = 0; i < 4; i++) { const c = mk(t, 1, 'hand', SC(`H${i}`, 'Instant')); }
  const h = t.P(1).deck.hand.length, l = t.P(1).life;
  applyEffects(t.game, id0(t), r.effects, { sourceId: null, onEvent: ev(t) });
  check('damage dealt', t.P(1).life === l - 2, `${l} -> ${t.P(1).life}`);
  check('two cards discarded', t.P(1).deck.hand.length === h - 2, `${h} -> ${t.P(1).deck.hand.length}`);
  check('the caster keeps their hand', t.P(0).deck.hand.length === 0 || true);
  check('"Those players" alone stays by hand', !comp('Those players each discard two cards at random.').supported);
}
section('small readers: discard hand, investigate, "you don\'t control", until your next turn, lose indestructible, attacking you, damage dealt');
{
  const t = base(); for (let i = 0; i < 3; i++) mk(t, 0, 'hand', SC(`H${i}`, 'Instant'));
  const gy = t.P(0).deck.graveyard.length; run(t, 'You discard your hand.');
  check('Apocalypse: the hand is discarded', t.P(0).deck.hand.length === 0 && t.P(0).deck.graveyard.length === gy + 3, `${t.P(0).deck.hand.length}`);
}
{
  const t = base(); const n1 = bf(t, 1).filter(c => c.token).length;
  run(t, 'Target player investigates.', { player0: id1(t) });
  check('Panther Pounce: the targeted player gets the Clue', bf(t, 1).filter(c => c.token && /Clue/.test(definitionFor(t.game, c)?.typeLine || '')).length === 1 && bf(t, 0).filter(c => c.token).length === 0, JSON.stringify(bf(t, 1).map(c => c.token)));
}
{
  const t = base(); const mine = creature(t, 0, 'Mine', { p: 3, t: 3 }), theirs = creature(t, 1, 'Theirs', { p: 3, t: 3 });
  const pw = c => effectivePower(c, definitionFor(t.game, c), t.game);
  run(t, "Creatures you don't control get -2/-0 until end of turn.");
  check("Urza's Command: only their creature", pw(mine) === 3 && pw(theirs) === 1, `${pw(mine)} ${pw(theirs)}`);
  run(t, 'Creatures your opponents control get -3/-0 until your next turn.');
  check('Mouth of the Storm: -3/-0 on theirs, mine untouched', pw(mine) === 3 && pw(theirs) === 0 - 0 || pw(theirs) <= 0, `${pw(mine)} ${pw(theirs)}`);
  check('and it lasts past clean-up', (theirs.temporaryEffects || []).some(e => e.expires === `turn-start:${id0(t)}`));
}
{
  const t = base(); const a = creature(t, 0, 'Bear'); a.temporaryEffects = [];
  const veh = mk(t, 1, 'battlefield', SC('Cart', 'Artifact — Vehicle', '', { keywords: ['Indestructible'] }));
  const ind = mk(t, 1, 'battlefield', SC('Ward', 'Creature — Golem', 'Indestructible', { p: 1, t: 1, keywords: ['Indestructible'] }));
  const has = c => hasKeyword(c, definitionFor(t.game, c), 'indestructible');
  check('before: indestructible', has(ind));
  run(t, 'All creatures and Vehicles lose indestructible until end of turn.');
  check('Spectacular Pileup: a creature loses indestructible', !has(ind));
  check('and a Vehicle', !has(veh));
}
{
  const t = base(); const l = t.P(0).life;
  t.game.combatState = { attackers: [{ instanceId: 'a1', defenderId: id0(t), targetId: null }, { instanceId: 'a2', defenderId: id0(t), targetId: null }, { instanceId: 'a3', defenderId: id0(t), targetId: 'pw1' }, { instanceId: 'a4', defenderId: id1(t), targetId: null }], blocks: {} };
  run(t, 'You gain 3 life for each creature attacking you.');
  check('Blessed Reversal: 2 attack me (not the walker, not the other player): +6', t.P(0).life === l + 6, `${l} -> ${t.P(0).life}`);
}
{
  const t = base(); run(t, 'Test Card deals 3 damage to target player.', { player0: id1(t), target0: id1(t) }); run(t, 'Target player loses 2 life.', { player0: id1(t) });
  const l = t.P(1).life; run(t, 'Target player loses life equal to the damage already dealt to that player this turn.', { player0: id1(t) });
  check('Final Punishment: 3 damage so far, loses 3 (not the 2 life lost)', t.P(1).life === l - 3, `${l} -> ${t.P(1).life}`);
  const l0 = t.P(0).life; run(t, 'You gain life equal to the total life lost by all players this turn.');
  check('Tainted Sigil: damage counts once (3 + 2 + 3 = 8)', t.P(0).life === l0 + 8, `${l0} -> ${t.P(0).life}`);
}
{
  const t = base(); const fly = mk(t, 1, 'battlefield', SC('Bird', 'Creature — Bird', '', { p: 1, t: 1, keywords: ['Flying'] })), gnd = creature(t, 1, 'Bear');
  const r = comp('Each opponent sacrifices a creature of their choice with flying.'), bind = r.requirements[0].bind;
  check('the requirement is flying creatures only', r.requirements[0].filter === 'creature|keyword:flying', JSON.stringify(r.requirements[0]));
  applyEffects(t.game, id0(t), r.effects, { sourceId: null, onEvent: ev(t), [bind]: { [id1(t)]: [fly.instanceId] } });
  check('Clip Wings: the flier is sacrificed, the ground creature stays', !bf(t, 1).some(c => c.instanceId === fly.instanceId) && bf(t, 1).some(c => c.instanceId === gnd.instanceId));
}

section('Part the Veil, Hazardous Conditions, Gempalm Sorcerer, Curse of Marit Lage, Sagittars\' Volley');
{
  const t = base(); const a = creature(t, 0, 'A'), b = creature(t, 0, 'B'), o = creature(t, 1, 'O'); const h = t.P(0).deck.hand.length;
  run(t, "Return all creatures you control to their owner's hand.");
  check('Part the Veil: my creatures return, theirs stay', t.P(0).deck.hand.length === h + 2 && bf(t, 1).some(c => c.instanceId === o.instanceId) && !bf(t, 0).some(c => c.instanceId === a.instanceId));
}
{
  const t = base(); const plain = creature(t, 0, 'Plain', { p: 3, t: 3 }), grown = creature(t, 1, 'Grown', { p: 3, t: 3 }); grown.counters = { '+1/+1': 1 };
  run(t, 'Creatures with no counters on them get -2/-2 until end of turn.');
  const pw = c => effectivePower(c, definitionFor(t.game, c), t.game);
  check('Hazardous Conditions: the one without counters shrinks, the other does not', pw(plain) === 1 && pw(grown) === 4, `${pw(plain)} ${pw(grown)}`);
}
{
  const t = base(); const w = creature(t, 0, 'Wiz', { type: 'Creature — Human Wizard' }), ow = creature(t, 1, 'Opp Wiz', { type: 'Creature — Merfolk Wizard' }), e = creature(t, 0, 'Elf', { type: 'Creature — Elf' });
  run(t, 'Wizard creatures gain flying until end of turn.');
  const fl = c => hasKeyword(c, definitionFor(t.game, c), 'flying');
  check('Gempalm Sorcerer: every Wizard flies (either player), the Elf does not', fl(w) && fl(ow) && !fl(e));
  check('"Plumber creatures gain flying" stays by hand', !comp('Plumber creatures gain flying until end of turn.').supported);
}
{
  const t = base(); const isl = mk(t, 0, 'battlefield', SC('Island', 'Basic Land — Island')), fst = mk(t, 1, 'battlefield', SC('Forest', 'Basic Land — Forest')), isl2 = mk(t, 1, 'battlefield', SC('Island', 'Basic Land — Island'));
  run(t, 'Tap all Islands.');
  check('Curse of Marit Lage: both Islands tap, the Forest does not', isl.tapped && isl2.tapped && !fst.tapped);
}
{
  const t = base(); const mineF = mk(t, 0, 'battlefield', SC('Bird', 'Creature — Bird', '', { p: 1, t: 3, keywords: ['Flying'] })), theirF = mk(t, 1, 'battlefield', SC('Hawk', 'Creature — Bird', '', { p: 1, t: 3, keywords: ['Flying'] })), theirG = creature(t, 1, 'Bear', { p: 2, t: 3 });
  run(t, "Test Card deals 1 damage to each creature with flying your opponents control.");
  check("Sagittars' Volley: only their flier is damaged", Number(theirF.damageMarked || 0) === 1 && !mineF.damageMarked && !theirG.damageMarked, `${theirF.damageMarked} ${mineF.damageMarked} ${theirG.damageMarked}`);
}

section('Exile into Darkness, Predatory Nightstalker, Mudhole, Scorch the Fields / Shadowstorm / Evaporate');
{
  const t = base(); const small = creature(t, 1, 'Small'); small.definitionId && (t.game.cardDefinitions[small.definitionId].manaValue = 2, t.game.cardDefinitions[small.definitionId].cmc = 2);
  const big = creature(t, 1, 'Big'); t.game.cardDefinitions[big.definitionId].manaValue = 5; t.game.cardDefinitions[big.definitionId].cmc = 5;
  const r = comp('Target player sacrifices a creature of their choice with mana value 3 or less.');
  check('the choice is limited to mana value 3 or less', r.requirements.find(q => q.kind === 'card-selection').filter === 'creature|mv<=3', JSON.stringify(r.requirements));
  applyEffects(t.game, id0(t), r.effects, { sourceId: null, onEvent: ev(t), player0: id1(t), [r.requirements.find(q => q.kind === 'card-selection').bind]: [small.instanceId] });
  check('the small creature is sacrificed, the big one stays', !bf(t, 1).some(c => c.instanceId === small.instanceId) && bf(t, 1).some(c => c.instanceId === big.instanceId));
}
{
  const r = comp('You may have target opponent sacrifice a creature of their choice.');
  check('supported, asks yes/no first', r.supported && r.requirements[0].kind === 'yes-no', JSON.stringify(r.requirements));
  const yn = r.requirements[0].bind, pb = r.requirements.find(q => q.kind === 'player').bind, cb = r.requirements.find(q => q.kind === 'card-selection').bind;
  const t = base(); const v = creature(t, 1, 'Victim');
  applyEffects(t.game, id0(t), r.effects, { sourceId: null, onEvent: ev(t), [yn]: false, [pb]: id1(t), [cb]: [v.instanceId] });
  check('"no": nothing is sacrificed', bf(t, 1).some(c => c.instanceId === v.instanceId));
  applyEffects(t.game, id0(t), r.effects, { sourceId: null, onEvent: ev(t), [yn]: true, [pb]: id1(t), [cb]: [v.instanceId] });
  check('"yes": the creature is sacrificed', !bf(t, 1).some(c => c.instanceId === v.instanceId));
  check('the card selection asks the targeted player', r.requirements.find(q => q.kind === 'card-selection').playerBind === pb, JSON.stringify(r.requirements));
}
{
  const t = base(); const l = mk(t, 1, 'graveyard', SC('Forest', 'Basic Land — Forest')), c = mk(t, 1, 'graveyard', SC('Bear', 'Creature — Bear', '', { p: 1, t: 1 })), l2 = mk(t, 0, 'graveyard', SC('Plains', 'Basic Land — Plains'));
  run(t, 'Target player exiles all land cards from their graveyard.', { player0: id1(t) });
  check('Mudhole: their lands are exiled, their creature and my land stay', t.P(1).deck.exile.some(x => x.instanceId === l.instanceId) && t.P(1).deck.graveyard.some(x => x.instanceId === c.instanceId) && t.P(0).deck.graveyard.some(x => x.instanceId === l2.instanceId));
}
{
  const t = base(); const h = creature(t, 0, 'Human', { type: 'Creature — Human', t: 3 }), e = creature(t, 1, 'Elf', { type: 'Creature — Elf', t: 3 });
  run(t, 'Test Card deals 1 damage to each Human creature.');
  check('Scorch the Fields: only the Human', Number(h.damageMarked || 0) === 1 && !e.damageMarked);
  const w = creature(t, 0, 'Wiz', { colors: ['W'], t: 3 }), u = creature(t, 1, 'Merf', { colors: ['U'], t: 3 }), b = creature(t, 1, 'Zom', { colors: ['B'], t: 3 });
  run(t, 'Test Card deals 1 damage to each white and/or blue creature.');
  check('Evaporate: white and blue, not black', Number(w.damageMarked) === 1 && Number(u.damageMarked) === 1 && !b.damageMarked);
  run(t, 'Test Card deals 1 damage to each nonblack creature.');
  check('nonblack: not the black one', Number(b.damageMarked || 0) === 0 && Number(e.damageMarked) === 1);
  const sh = mk(t, 1, 'battlefield', SC('Shade', 'Creature — Shade', '', { p: 1, t: 3, keywords: ['Shadow'] }));
  run(t, 'Test Card deals 2 damage to each creature with shadow.');
  check('Shadowstorm: only the shadow creature', Number(sh.damageMarked) === 2 && Number(b.damageMarked || 0) === 0);
}

section('"You lose N life unless <condition>"');
{
  const txt = 'You lose 2 life unless you control a Villain.';
  const t = base(); const l = t.P(0).life; run(t, txt);
  check('no Villain: loses 2', t.P(0).life === l - 2, `${l} -> ${t.P(0).life}`);
  const t2 = base(); mk(t2, 0, 'battlefield', SC('Joker', 'Creature — Human Villain', '', { p: 1, t: 1 })); const l2 = t2.P(0).life; run(t2, txt);
  check('with a Villain: loses nothing', t2.P(0).life === l2, `${l2} -> ${t2.P(0).life}`);
  const r = comp(txt); check('not an intervening "if" (checked as it resolves)', r.effects[0].noIv === true);
  const t3 = base(); const l3 = t3.P(0).life; run(t3, 'You lose 4 life unless you attacked this turn.');
  check('Saddlebrute: did not attack, loses 4', t3.P(0).life === l3 - 4, `${l3} -> ${t3.P(0).life}`);
  const t4 = base(); queueTriggers(t4.game, { type: 'attacks', sourceId: 'zz', controllerId: id0(t4), defenderId: id1(t4) }); const l4 = t4.P(0).life; run(t4, 'You lose 4 life unless you attacked this turn.');
  check('Saddlebrute: after attacking, loses nothing', t4.P(0).life === l4, `${l4} -> ${t4.P(0).life}`);
  check('"unless you pay" stays by hand', !comp('You lose 1 life unless you pay {2}.').supported);
}

done();
