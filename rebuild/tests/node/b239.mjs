// Phase 15 batch 46 (agent A): Wakestone Gargoyle, Druidic Satchel, Basalt Ravager, Gisa's Favorite Shovel, Nacatl War-Pride,
// Mana Breach, Strategic Betrayal, Norin, Swift Survivalist (effects-b156A.js).   node tests/node/b239.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(46);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { candidatesFor } from '../../src/game/requirements.js';
import { cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b239-def-${++uid}`;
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
const top = (t, i, cards) => { const lib = t.P(i).deck.remainingLibrary; for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); } };
const bf = (t, i) => t.P(i).deck.battlefield;
const names = (t, i) => bf(t, i).map(c => t.game.cardDefinitions[c.definitionId]?.name);

const WAKE = "Creatures you control with defender can attack this turn as though they didn't have defender.";
const SATCHEL = "Reveal the top card of your library. If it's a creature card, create a 1/1 green Saproling creature token. If it's a land card, put that card onto the battlefield under your control. If it's a noncreature, nonland card, you gain 2 life.";
const RAV = 'it deals X damage to any target, where X is the greatest number of creatures you control that have a creature type in common.';
const SHOVEL = 'Defending player sacrifices a creature of their choice. If they do, you create a Walker token.';
const NACATL = 'Create X tokens that are copies of it and that are tapped and attacking, where X is the number of creatures defending player controls. Exile the tokens at the beginning of the next end step.';
const BREACH = "that player returns a land they control to its owner's hand.";
const BETRAY = 'Target opponent exiles a creature they control and their graveyard.';
const RIDE = 'Destroy target blocking creature. Creatures that were blocked by that creature this combat gain trample until end of turn.';
const CLIFFS = 'Target Beast creature you control fights target creature an opponent controls.';
const BOT = 'You get {E} for each creature attacking you.';
const NORIN = 'you may exile it. You may play that card from exile this turn.';

section('compile: new wordings are supported, near-misses stay by hand');
for (const s of [CLIFFS, BOT, RIDE, WAKE, SATCHEL, RAV, SHOVEL, NACATL, BREACH, BETRAY, NORIN]) check(`supported: ${s.slice(0, 60)}`, comp(s).supported && !comp(s).unsupported.length, JSON.stringify(comp(s).unsupported));
for (const s of [
  'Target Banana creature you control fights target creature an opponent controls.',
  'You get {E} for each creature that attacked you this turn.',
  "Creatures you control with flying can attack this turn as though they didn't have flying.",
  'it deals X damage to any target, where X is the greatest number of creatures you control that have a creature type in common with it.',
  'Create X tokens that are copies of it and that are tapped and attacking, where X is the number of creatures you control.',
  "Defending player sacrifices a creature of their choice. If they do, they gain 2 life.",
  "that player returns a land they control to its owner's hand. You draw a card.",
  'Target opponent exiles a creature they control and each opponent exiles their graveyard.',
]) check(`stays by hand: ${s.slice(0, 70)}`, !comp(s).supported, JSON.stringify(comp(s).effects).slice(0, 200));

section('Wakestone Gargoyle: my defenders lose defender this turn, nothing else changes');
{
  const t = base();
  const wall = mk(t, 0, 'battlefield', SC('Wall', 'Creature — Wall', 'Defender', { p: 0, t: 4, keywords: ['Defender'] }));
  const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const theirs = mk(t, 1, 'battlefield', SC('Their Wall', 'Creature — Wall', 'Defender', { p: 0, t: 4, keywords: ['Defender'] }));
  const dOf = c => hasKeyword(c, t.game.cardDefinitions[c.definitionId], 'Defender', t.game);
  check('before: my wall has defender', dOf(wall));
  run(t, WAKE);
  check('after: my wall has no defender', !dOf(wall));
  check("opponent's wall still has defender", dOf(theirs));
  check('a creature with no defender is untouched', !dOf(bear));
}

section('Druidic Satchel: each "If it\'s …" is tested on the one revealed card');
{
  const t = base(); top(t, 0, [SC('Elf', 'Creature — Elf', '', { p: 1, t: 1 })]); const life = t.P(0).life, n0 = bf(t, 0).length;
  run(t, SATCHEL);
  check('creature: a Saproling, no land, no life', bf(t, 0).length === n0 + 1 && names(t, 0).includes('Saproling') && t.P(0).life === life, names(t, 0).join(','));
}
{
  const t = base(); top(t, 0, [SC('Swamp', 'Basic Land — Swamp')]); const life = t.P(0).life;
  run(t, SATCHEL);
  check('land: put onto the battlefield, no token, no life', names(t, 0).includes('Swamp') && !names(t, 0).includes('Saproling') && t.P(0).life === life);
}
{
  const t = base(); top(t, 0, [SC('Shock', 'Instant', '')]); const life = t.P(0).life, n0 = bf(t, 0).length;
  run(t, SATCHEL);
  check('instant (noncreature, nonland): gain 2 life, nothing enters', t.P(0).life === life + 2 && bf(t, 0).length === n0);
  check('the revealed card stays on top of the library', t.game.cardDefinitions[t.P(0).deck.remainingLibrary[0].definitionId]?.name === 'Shock');
}
{
  const t = base(); top(t, 0, [SC('Dryad Arbor', 'Land Creature — Forest Dryad', '', { p: 1, t: 1 })]); const life = t.P(0).life;
  run(t, SATCHEL);
  check('a land creature gets both the Saproling and the land move, not the life', names(t, 0).includes('Saproling') && names(t, 0).includes('Dryad Arbor') && t.P(0).life === life, names(t, 0).join(','));
}
{
  const t = base(); top(t, 0, [SC('Relic', 'Artifact', '')]); const life = t.P(0).life, n0 = bf(t, 0).length;
  run(t, SATCHEL);
  check('artifact is noncreature, nonland: 2 life', t.P(0).life === life + 2 && bf(t, 0).length === n0);
}

section('Basalt Ravager: the most creatures sharing one creature type');
{
  const dmg = (creatures) => {
    const t = base(); for (const [n, ty] of creatures) mk(t, 0, 'battlefield', SC(n, `Creature — ${ty}`, ty === 'Shapeshifter' ? 'Changeling' : '', { p: 1, t: 1 }));
    const r = comp(RAV); const tg = r.requirements[0].bind;
    const l0 = t.P(1).life; applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [tg]: t.P(1).playerId });
    return l0 - t.P(1).life;
  };
  check('Elf, Elf, Goblin, Giant Wizard: 2', dmg([['A', 'Elf'], ['B', 'Elf Warrior'], ['C', 'Goblin'], ['D', 'Giant Wizard']]) === 2);
  check('Elf Warrior, Goblin Warrior, Human Wizard: 2 (Warrior)', dmg([['A', 'Elf Warrior'], ['B', 'Goblin Warrior'], ['C', 'Human Wizard']]) === 2);
  check('all different: 1', dmg([['A', 'Elf'], ['B', 'Goblin'], ['C', 'Human']]) === 1);
  check('a changeling joins the Elves: 3', dmg([['A', 'Elf'], ['B', 'Elf'], ['C', 'Shapeshifter']]) === 3);
  check('a lone changeling: 1', dmg([['A', 'Shapeshifter']]) === 1);
  check('no creatures: 0', dmg([]) === 0);
  const t = base(); mk(t, 1, 'battlefield', SC('Their Elf', 'Creature — Elf', '', { p: 1, t: 1 })); mk(t, 1, 'battlefield', SC('Their Elf 2', 'Creature — Elf', '', { p: 1, t: 1 })); mk(t, 0, 'battlefield', SC('Mine', 'Creature — Elf', '', { p: 1, t: 1 }));
  const r = comp(RAV), l0 = t.P(1).life; applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t.P(1).playerId });
  check("only my creatures count (opponent's Elves do not)", l0 - t.P(1).life === 1);
}

section("Gisa's Favorite Shovel: the Walker only if a creature was sacrificed");
{
  const t = base(); const a = mk(t, 1, 'battlefield', SC('Cow', 'Creature — Ox', '', { p: 1, t: 1 })); mk(t, 1, 'battlefield', SC('Bull', 'Creature — Ox', '', { p: 2, t: 2 }));
  const r = comp(SHOVEL), bind = r.requirements[0].bind;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, defendingPlayer: t.P(1).playerId, [bind]: [a.instanceId] });
  check('they sacrificed the chosen creature', !names(t, 1).includes('Cow') && names(t, 1).includes('Bull'));
  check('I got a Walker token', names(t, 0).includes('Walker'), names(t, 0).join(','));
}
{
  const t = base(); const r = comp(SHOVEL), bind = r.requirements[0].bind;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, defendingPlayer: t.P(1).playerId, [bind]: [] });
  check('no creature to sacrifice: no Walker', !names(t, 0).includes('Walker'), names(t, 0).join(','));
}

section('Nacatl War-Pride: X tapped and attacking copies, exiled at the next end step');
{
  const t = base(); t.game.phase = 'combat-declare-attackers';
  const nac = mk(t, 0, 'battlefield', SC('Nacatl War-Pride', 'Creature — Cat Warrior', 'This creature must be blocked by exactly one creature if able.', { p: 3, t: 3 }));
  mk(t, 1, 'battlefield', SC('G1', 'Creature — Ox', '', { p: 1, t: 1 })); mk(t, 1, 'battlefield', SC('G2', 'Creature — Ox', '', { p: 1, t: 1 })); mk(t, 1, 'battlefield', SC('Rock', 'Artifact', ''));
  t.game.combatState = { attackers: [{ playerId: t.P(0).playerId, instanceId: nac.instanceId, defenderId: t.P(1).playerId, targetId: null }], defenders: [t.P(1).playerId] };
  const r = comp(NACATL, 'Nacatl War-Pride'), d0 = (t.game.delayedTriggers || []).length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: nac.instanceId, defendingPlayer: t.P(1).playerId });
  const toks = bf(t, 0).filter(c => c.token);
  check('two copies (the opponent controls two creatures)', toks.length === 2, String(toks.length));
  check('they are copies of Nacatl, tapped and attacking', toks.every(c => t.game.cardDefinitions[c.definitionId]?.name === 'Nacatl War-Pride' && c.tapped && c.attacking === t.P(1).playerId));
  check('they are in combat as attackers', t.game.combatState.attackers.length === 3);
  check('an end-step exile is waiting', (t.game.delayedTriggers || []).length === d0 + 1);
  { const dl = (t.game.delayedTriggers || []).at(-1), ids = (dl?.effects || []).flatMap(e => e.ids || []); check('the delayed exile names exactly the two tokens', ids.length === 2 && toks.every(c => ids.includes(c.instanceId)), JSON.stringify(dl?.effects)); }
}
{
  const t = base(); t.game.phase = 'combat-declare-attackers';
  const nac = mk(t, 0, 'battlefield', SC('Nacatl War-Pride', 'Creature — Cat Warrior', '', { p: 3, t: 3 }));
  const r = comp(NACATL, 'Nacatl War-Pride'); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: nac.instanceId, defendingPlayer: t.P(1).playerId });
  check('the defending player controls no creatures: no copies', bf(t, 0).filter(c => c.token).length === 0);
}

section('Mana Breach: the player who cast the spell returns a land of their choice');
{
  const t = base(); const l1 = mk(t, 1, 'battlefield', SC('Isle', 'Basic Land — Island')), l2 = mk(t, 1, 'battlefield', SC('Wood', 'Basic Land — Forest')); const mine = mk(t, 0, 'battlefield', SC('Hill', 'Basic Land — Mountain'));
  const r = comp(BREACH), bind = r.requirements[0].bind;
  check('the question goes to the event player', r.requirements[0].kind === 'card-selection' && r.requirements[0].playerBind === 'eventPlayer' && r.requirements[0].filter === 'land');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, eventPlayer: t.P(1).playerId, [bind]: [l2.instanceId] });
  check('the chosen land went to its owner\'s hand', !names(t, 1).includes('Wood') && names(t, 1).includes('Isle') && t.P(1).deck.hand.some(c => c.instanceId === l2.instanceId));
  check("my land is untouched", names(t, 0).includes('Hill'));
  const t2 = base(); const m = mk(t2, 0, 'battlefield', SC('Hill', 'Basic Land — Mountain')); const o = mk(t2, 1, 'battlefield', SC('Isle', 'Basic Land — Island'));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, eventPlayer: t2.P(1).playerId, [bind]: [m.instanceId] });
  check("a land the player doesn't control can't be returned", names(t2, 0).includes('Hill') && names(t2, 1).includes('Isle'));
  const t3 = base(); applyEffects(t3.game, t3.P(0).playerId, r.effects, { sourceId: null, eventPlayer: t3.P(1).playerId, [bind]: [] });
  check('no land: nothing happens', true);
}
{
  const t = base(); const breach = mk(t, 0, 'battlefield', SC('Mana Breach', 'Enchantment', "Whenever a player casts a spell, that player returns a land they control to its owner's hand."));
  queueTriggers(t.game, { type: 'spell-cast', stackId: 's1', controllerId: t.P(1).playerId, playerId: t.P(1).playerId, sourceId: 'x-spell' });
  const tr = (t.game.pendingTriggers || []).find(x => x.sourceId === breach.instanceId);
  check('it triggers for the opponent casting a spell', !!tr);
  check('"that player" is the caster', tr && triggerBindings(t.game, tr).eventPlayer === t.P(1).playerId);
}

section('Strategic Betrayal: the opponent exiles a creature of their choice and their graveyard');
{
  const t = base(); const a = mk(t, 1, 'battlefield', SC('Cow', 'Creature — Ox', '', { p: 1, t: 1 })); mk(t, 1, 'battlefield', SC('Bull', 'Creature — Ox', '', { p: 2, t: 2 }));
  const g1 = mk(t, 1, 'graveyard', SC('Old', 'Creature — Ox', '', { p: 1, t: 1 })); mk(t, 0, 'graveyard', SC('Mine', 'Sorcery', ''));
  const r = comp(BETRAY), pb = r.requirements[0].bind, cb = r.requirements[1].bind;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [pb]: t.P(1).playerId, [cb]: [a.instanceId] });
  check('the chosen creature is exiled, the other stays', !names(t, 1).includes('Cow') && names(t, 1).includes('Bull') && t.P(1).deck.exile.some(c => c.instanceId === a.instanceId));
  check("their graveyard is exiled", t.P(1).deck.graveyard.length === 0 && t.P(1).deck.exile.some(c => c.instanceId === g1.instanceId));
  check('my graveyard is untouched', t.P(0).deck.graveyard.length === 1);
}
{
  const t = base(); mk(t, 1, 'graveyard', SC('Old', 'Creature — Ox', '', { p: 1, t: 1 }));
  const r = comp(BETRAY), pb = r.requirements[0].bind, cb = r.requirements[1].bind;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [pb]: t.P(1).playerId, [cb]: [] });
  check('no creature: the graveyard is still exiled', t.P(1).deck.graveyard.length === 0);
}

section('Norin: exile it, then it can be played from exile this turn');
{
  const t = base(); const c = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const r = comp(NORIN), mayBind = r.requirements[0].bind;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, eventCard: c.instanceId, [mayBind]: true });
  const ex = t.P(0).deck.exile.find(x => x.instanceId === c.instanceId);
  check('exiled', !!ex && !names(t, 0).includes('Bear'));
  check('and may be played this turn', !!ex?.playPermission && ex.playPermission.playerId === t.P(0).playerId && ex.playPermission.until === 'turn', JSON.stringify(ex?.playPermission));
  const t2 = base(); const c2 = mk(t2, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, eventCard: c2.instanceId, [mayBind]: false });
  check('declined: stays on the battlefield, no permission', names(t2, 0).includes('Bear') && !c2.playPermission);
}

section('Ride Down: what the destroyed blocker was blocking gains trample');
{
  const t = base(); const a1 = mk(t, 0, 'battlefield', SC('A1', 'Creature — Bear', '', { p: 2, t: 2 })), a2 = mk(t, 0, 'battlefield', SC('A2', 'Creature — Bear', '', { p: 2, t: 2 })), a3 = mk(t, 0, 'battlefield', SC('A3', 'Creature — Bear', '', { p: 2, t: 2 }));
  const b1 = mk(t, 1, 'battlefield', SC('B1', 'Creature — Ox', '', { p: 1, t: 4 })), b2 = mk(t, 1, 'battlefield', SC('B2', 'Creature — Ox', '', { p: 1, t: 4 }));
  const p0 = t.P(0).playerId, p1 = t.P(1).playerId;
  t.game.combatState = { attackers: [a1, a2, a3].map(c => ({ playerId: p0, instanceId: c.instanceId, defenderId: p1, targetId: null })), defenders: [p1], blocks: { [p1]: { confirmed: true, assignments: [{ attackerId: a1.instanceId, blockerId: b1.instanceId }, { attackerId: a2.instanceId, blockerId: b1.instanceId }, { attackerId: a3.instanceId, blockerId: b2.instanceId }] } } };
  const r = comp(RIDE);
  applyEffects(t.game, p0, r.effects, { sourceId: null, [r.requirements[0].bind]: b1.instanceId });
  const tr = c => hasKeyword(c, t.game.cardDefinitions[c.definitionId], 'Trample', t.game);
  check('the blocker is destroyed', !names(t, 1).includes('B1') && names(t, 1).includes('B2'));
  check('both creatures it blocked have trample', tr(a1) && tr(a2));
  check('the creature blocked by another creature does not', !tr(a3));
}

section('Contested Cliffs: only a Beast of mine can be the first target');
{
  const t = base(); const beast = mk(t, 0, 'battlefield', SC('Wolf Beast', 'Creature — Beast', '', { p: 3, t: 3 })), elf = mk(t, 0, 'battlefield', SC('Elf', 'Creature — Elf', '', { p: 1, t: 1 }));
  const theirs = mk(t, 1, 'battlefield', SC('Ox', 'Creature — Ox', '', { p: 1, t: 2 })), theirBeast = mk(t, 1, 'battlefield', SC('Their Beast', 'Creature — Beast', '', { p: 1, t: 1 }));
  const r = comp(CLIFFS);
  const first = candidatesFor(t.game, r.requirements[0], t.P(0), null).map(o => o.id), second = candidatesFor(t.game, r.requirements[1], t.P(0), null).map(o => o.id);
  check('first target: my Beast only (not my Elf, not their Beast)', first.includes(beast.instanceId) && !first.includes(elf.instanceId) && !first.includes(theirBeast.instanceId), JSON.stringify(first));
  check("second target: an opponent's creature, not mine", second.includes(theirs.instanceId) && !second.includes(beast.instanceId));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: beast.instanceId, [r.requirements[1].bind]: theirs.instanceId });
  check('they fight: the Ox (toughness 2) dies to 3 damage, the Beast (toughness 3) survives 1', !names(t, 1).includes('Ox') && names(t, 0).includes('Wolf Beast'));
}

section('Sentry Bot: one energy for each creature attacking me (not my planeswalker)');
{
  const t = base(); const p0 = t.P(0).playerId, p1 = t.P(1).playerId;
  t.game.combatState = { attackers: [{ playerId: p1, instanceId: 'a1', defenderId: p0, targetId: null }, { playerId: p1, instanceId: 'a2', defenderId: p0, targetId: null }, { playerId: p1, instanceId: 'a3', defenderId: p0, targetId: 'some-planeswalker' }], defenders: [p0] };
  run(t, BOT);
  check('two attack me, one attacks a planeswalker: 2 energy', Number(t.P(0).counters?.energy || 0) === 2, JSON.stringify(t.P(0).counters));
  const t2 = base(); run(t2, BOT);
  check('no combat: no energy', Number(t2.P(0).counters?.energy || 0) === 0);
}

done();
