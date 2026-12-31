// Phase 14 batch 89 (long tail, agent B): one-card readers in effects-b199B.js, played through the real engine.   node tests/node/b372.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(372);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, locateCardInGame } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { gatherRequirements } from '../../src/game/requirements.js';
import { triggerBindings, castText } from '../../src/game/ops.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { definitionFor } from '../../src/engine/effects.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `z${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.mv || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b372-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return (t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c.instanceId) || c;
}
function base(n = 2) {
  const t = newGame(Array(n).fill('simic')); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
const bear = (t, i, name = 'Bear', x = { p: 2, t: 2 }, type = 'Creature — Bear') => mk(t, i, 'battlefield', SC(name, type, '', x));
const where = (t, c) => locateCardInGame(t.game, c.instanceId)?.zone;
const onEvent = t => e => queueTriggers(t.game, e);
/** Compile `text` for card `name`, answer its questions with `pick(decision)`, then resolve. Returns the offered options per question. */
function run(t, text, name, pick = () => undefined, bindings = {}) {
  const r = compileEffectText(text, { sourceName: name });
  if (!r.supported) { check(`${name}: supported`, false, JSON.stringify(r.unsupported)); return { offered: [], r, bindings }; }
  const offered = [], b = { sourceId: null, ...bindings };
  gatherRequirements(t.game, { player: t.P(0), source: null, sourceName: name }, r.requirements, b, (key, build) => {
    const d = build(); offered.push(d);
    const v = pick(d, offered.length - 1);
    if (v !== undefined) return v;
    if (d.kind === 'choose-many') return d.options.slice(0, d.max).map(o => o.id);
    if (d.kind === 'number') return d.min;
    return d.options?.[0]?.id ?? null;
  });
  const notes = applyEffects(t.game, t.P(0).playerId, r.effects, { ...b, onEvent: onEvent(t) });
  return { offered, r, bindings: b, notes };
}
const resolvePending = (t, pick) => {
  for (const row of (t.game.pendingTriggers || []).splice(0)) {
    const bindings = triggerBindings(t.game, row);
    const fx = row.compiled?.effects;
    if (fx) applyEffects(t.game, row.controllerId, fx, { ...bindings, onEvent: onEvent(t) });
  }
};
const ids = d => (d?.options || []).map(o => o.id);

section('Hypnox');
{
  const t = base(); const text = "When this creature enters, if you cast it from your hand, exile all cards from target opponent's hand.\nWhen this creature leaves the battlefield, return the exiled cards to their owner's hand.";
  const h = mk(t, 0, 'battlefield', SC('Hypnox', 'Creature — Nightmare Horror', `Flying\n${text}`, { p: 8, t: 8 }));
  const a = mk(t, 1, 'hand', SC('A', 'Instant')), b = mk(t, 1, 'hand', SC('B', 'Land'));
  h.castFromZone = 'hand'; h.wasCast = true;
  queueTriggers(t.game, { type: 'enters-battlefield', sourceId: h.instanceId, definitionId: h.definitionId, controllerId: t.P(0).playerId, typeLine: 'Creature' });
  for (const row of (t.game.pendingTriggers || []).splice(0)) applyEffects(t.game, row.controllerId, row.compiled.effects, { ...triggerBindings(t.game, row), player0: t.P(1).playerId, onEvent: onEvent(t) });
  check('cast from hand: both cards exiled', where(t, a) === 'exile' && where(t, b) === 'exile', `${where(t, a)} ${where(t, b)}`);
  moveCard(t.game, h.instanceId, 'graveyard', { onEvent: onEvent(t) });
  resolvePending(t);
  check('leaves: the cards go back to their owner\u2019s hand', where(t, a) === 'hand' && where(t, b) === 'hand', `${where(t, a)} ${where(t, b)}`);
}
{
  const t = base(); const h = mk(t, 0, 'battlefield', SC('Hypnox', 'Creature', '', { p: 8, t: 8 })); const a = mk(t, 1, 'hand', SC('A', 'Instant'));
  run(t, "if you cast it from your hand, exile all cards from target opponent's hand.", 'Hypnox', undefined, { sourceId: h.instanceId, eventCard: h.instanceId });
  check('not cast (put onto the battlefield): nothing is exiled', where(t, a) === 'hand');
}

section('Time to Feed / Burn Away / Joust');
{
  const t = base(); const big = bear(t, 0, 'Big', { p: 5, t: 5 }), small = bear(t, 1); const life = t.P(0).life;
  const o = run(t, 'Choose target creature an opponent controls. When that creature dies this turn, you gain 3 life. Target creature you control fights that creature.', 'Time to Feed');
  check('offers theirs first, then yours', ids(o.offered[0]).join() === small.instanceId && ids(o.offered[1]).join() === big.instanceId);
  check('the fight happens', small.damageMarked === 5 || where(t, small) === 'graveyard', `${small.damageMarked}`);
  if (where(t, small) === 'battlefield') moveCard(t.game, small.instanceId, 'graveyard', { onEvent: onEvent(t) });
  resolvePending(t);
  check('and it dying this turn gains 3', t.P(0).life === life + 3, `${t.P(0).life - life}`);
}
{
  const t = base(); const v = bear(t, 1, 'Wall', { p: 0, t: 9 }); const g1 = mk(t, 1, 'graveyard', SC('Old', 'Instant')), mine = mk(t, 0, 'graveyard', SC('Mine', 'Instant'));
  run(t, "Burn Away deals 6 damage to target creature. When that creature dies this turn, exile its controller's graveyard.", 'Burn Away');
  check('6 damage', v.damageMarked === 6, `${v.damageMarked}`);
  check('graveyard kept while it lives', where(t, g1) === 'graveyard');
  moveCard(t.game, v.instanceId, 'graveyard', { onEvent: onEvent(t) });
  resolvePending(t);
  check("when it dies: its controller's graveyard is exiled, not yours", where(t, g1) === 'exile' && where(t, v) === 'exile' && where(t, mine) === 'graveyard', `${where(t, g1)} ${where(t, v)} ${where(t, mine)}`);
}
for (const [type, p, tough] of [['Creature — Human Knight', 4, 3], ['Creature — Bear', 2, 2]]) {
  const t = base(); const k = mk(t, 0, 'battlefield', SC('Mine', type, '', { p: 2, t: 2 })), foe = bear(t, 1, 'Foe', { p: 1, t: 10 });
  run(t, "Choose target creature you control and target creature you don't control. The creature you control gets +2/+1 until end of turn if it's a Knight. Then those creatures fight each other.", 'Joust');
  check(`Joust with a ${type}: ${p}/${tough}, fights for ${p}`, effectivePower(k, definitionFor(t.game, k), t.game) === p && effectiveToughness(k, definitionFor(t.game, k), t.game) === tough && foe.damageMarked === p, `${foe.damageMarked}`);
}

section('Relic Crush / Mana Seism');
{
  const t = base(); const a = mk(t, 1, 'battlefield', SC('Rock', 'Artifact')), b = mk(t, 1, 'battlefield', SC('Aura', 'Enchantment')), c = bear(t, 1);
  const o = run(t, 'Destroy target artifact or enchantment and up to one other target artifact or enchantment.', 'Relic Crush');
  check('offers the artifact and enchantment only, one or two', ids(o.offered[0]).sort().join() === [a.instanceId, b.instanceId].sort().join() && o.offered[0].min === 1 && o.offered[0].max === 2);
  check('both destroyed, creature stays', where(t, a) === 'graveyard' && where(t, b) === 'graveyard' && where(t, c) === 'battlefield');
}
{
  const t = base(); const l1 = mk(t, 0, 'battlefield', SC('L1', 'Land')), l2 = mk(t, 0, 'battlefield', SC('L2', 'Land')), l3 = mk(t, 0, 'battlefield', SC('L3', 'Land'));
  run(t, 'Sacrifice any number of lands, then add that much {C}.', 'Mana Seism', d => [l1.instanceId, l3.instanceId]);
  check('two sacrificed, one kept', where(t, l1) === 'graveyard' && where(t, l3) === 'graveyard' && where(t, l2) === 'battlefield');
  check('two colorless mana', Number(t.P(0).mana.available?.C || 0) === 2, JSON.stringify(t.P(0).mana));
}

section("Offspring's Revenge / Soul Separator");
{
  const t = base(); const g = mk(t, 0, 'graveyard', SC('Angel', 'Creature — Angel', 'Flying', { p: 4, t: 4, colors: ['W'], keywords: ['Flying'] }));
  mk(t, 0, 'graveyard', SC('Elf', 'Creature — Elf', '', { p: 1, t: 1, colors: ['G'] }));
  const o = run(t, "exile target red, white, or black creature card from your graveyard. Create a token that's a copy of that card, except it's 1/1. It gains haste until your next turn.", "Offspring's Revenge");
  check('only the white one is offered', ids(o.offered[0]).join() === g.instanceId, JSON.stringify(ids(o.offered[0])));
  const tok = t.P(0).deck.battlefield.find(c => c.token || /Angel/.test(definitionFor(t.game, c)?.name || ''));
  const d = tok && definitionFor(t.game, tok);
  check('card exiled, 1/1 flying Angel copy with haste', where(t, g) === 'exile' && !!tok && effectivePower(tok, d, t.game) === 1 && effectiveToughness(tok, d, t.game) === 1 && cardHasKeyword(tok, d, 'haste', t.game) && cardHasKeyword(tok, d, 'flying', t.game), `${where(t, g)} ${!!tok}`);
}
{
  const t = base(); const g = mk(t, 0, 'graveyard', SC('Ogre', 'Creature — Ogre', '', { p: 3, t: 4 }));
  run(t, "Exile target creature card from your graveyard. Create a token that's a copy of that card, except it's 1/1, it's a Spirit in addition to its other types, and it has flying. Create a black Zombie creature token with power equal to that card's power and toughness equal to that card's toughness.", 'Soul Separator');
  const toks = t.P(0).deck.battlefield.map(c => [c, definitionFor(t.game, c)]);
  const spirit = toks.find(([, d]) => d.name === 'Ogre'), zombie = toks.find(([, d]) => d.name === 'Zombie');
  check('1/1 Ogre Spirit with flying', !!spirit && effectivePower(spirit[0], spirit[1], t.game) === 1 && /Ogre/.test(spirit[1].typeLine) && /Spirit/.test(spirit[1].typeLine) && cardHasKeyword(spirit[0], spirit[1], 'flying', t.game), spirit?.[1].typeLine);
  check('3/4 black Zombie', !!zombie && effectivePower(zombie[0], zombie[1], t.game) === 3 && effectiveToughness(zombie[0], zombie[1], t.game) === 4 && zombie[1].colors.join() === 'B');
}

section('Reward the Faithful / Embolden / Pollen Remedy');
{
  const t = base(3); mk(t, 0, 'battlefield', SC('Idol', 'Artifact', '', { mv: 5 })); mk(t, 1, 'battlefield', SC('Theirs', 'Artifact', '', { mv: 9 }));
  const l = [0, 1, 2].map(i => t.P(i).life);
  const o = run(t, 'Any number of target players each gain life equal to the greatest mana value among permanents you control.', 'Reward the Faithful', () => [t.P(0).playerId, t.P(2).playerId]);
  check('players offered', ids(o.offered[0]).length === 3);
  check('the chosen two gain 5 (your greatest), the third nothing', t.P(0).life === l[0] + 5 && t.P(1).life === l[1] && t.P(2).life === l[2] + 5, [0, 1, 2].map(i => t.P(i).life - l[i]).join());
}
for (const [name, text, total] of [['Embolden', 'Prevent the next 4 damage that would be dealt this turn to any number of targets, divided as you choose.', 4],
  ['Pollen Remedy', 'Prevent the next 3 damage that would be dealt this turn to any number of targets, divided as you choose.', 3],
  ['Pollen Remedy', 'Prevent the next 3 damage that would be dealt this turn to any number of targets, divided as you choose. If this spell was kicked, prevent the next 6 damage this way instead.', 6]]) {
  const t = base(); const v = bear(t, 0, 'Guard', { p: 2, t: 20 }); const life = t.P(0).life;
  run(t, text, name, d => (d.kind === 'choose-many' ? [v.instanceId, t.P(0).playerId] : d.kind === 'number' ? 1 : undefined));
  applyEffects(t.game, t.P(1).playerId, compileEffectText('Bolt deals 10 damage to target creature.', { sourceName: 'Bolt' }).effects, { sourceId: null, target0: v.instanceId });
  applyEffects(t.game, t.P(1).playerId, compileEffectText('Bolt deals 10 damage to target player.', { sourceName: 'Bolt' }).effects, { sourceId: null, player0: t.P(0).playerId, target0: t.P(0).playerId });
  check(`${name} (${total}): 1 on the creature, the rest on you`, v.damageMarked === 9 && life - t.P(0).life === 10 - (total - 1), `${v.damageMarked} ${life - t.P(0).life}`);
}
{
  const txt = 'Prevent the next 3 damage that would be dealt this turn to any number of targets, divided as you choose. If this spell was kicked, prevent the next 6 damage this way instead.';
  check('castText: kicked keeps the sentence, not kicked drops it', /next 6/.test(castText(txt, { kicked: true })) && !/next 6/.test(castText(txt, {})));
}

section('Flatman / Iron Fist / Psychic Pickpocket / Chief Montgomery Scott');
{
  const t = base(); const f = mk(t, 0, 'battlefield', SC('Flatman', 'Legendary Creature — Mutant', '', { p: 1, t: 10 }));
  run(t, "Switch Flatman's power and toughness until end of turn.", 'Flatman', undefined, { sourceId: f.instanceId });
  check('10/1', effectivePower(f, definitionFor(t.game, f), t.game) === 10 && effectiveToughness(f, definitionFor(t.game, f), t.game) === 1);
}
{
  const t = base(); const f = bear(t, 0, 'Iron Fist, Hero for Hire'), v = bear(t, 1, 'Big', { p: 1, t: 9 }); const life = t.P(1).life;
  run(t, 'Iron Fist deals 5 damage divided as you choose among up to five targets. Put five +1/+1 counters on Iron Fist.', 'Iron Fist, Hero for Hire', d => (d.kind === 'choose-many' ? [v.instanceId, t.P(1).playerId] : d.kind === 'number' ? 3 : undefined), { sourceId: f.instanceId });
  check('3 on the creature, 2 on the player, five counters', v.damageMarked === 3 && t.P(1).life === life - 2 && f.counters['+1/+1'] === 5, `${v.damageMarked} ${life - t.P(1).life}`);
}
{
  const t = base(); const o = bear(t, 0, 'Octopus'), v = bear(t, 1); const spell = mk(t, 0, 'hand', SC('Spell', 'Instant'));
  const lib = t.P(0).deck.remainingLibrary.length;
  run(t, "it connives. When it connives this way, return up to one target nonland permanent to its owner's hand.", 'Psychic Pickpocket', d => (/discard/i.test(d.prompt) ? (d.kind === 'choose-many' ? [spell.instanceId] : spell.instanceId) : d.options.some(x => x.id === v.instanceId) ? v.instanceId : undefined), { sourceId: o.instanceId, eventCard: o.instanceId });
  check('drew one, discarded the spell, got a counter, bounced theirs', t.P(0).deck.remainingLibrary.length === lib - 1 && where(t, spell) === 'graveyard' && o.counters?.['+1/+1'] === 1 && where(t, v) === 'hand', `${where(t, spell)} ${o.counters?.['+1/+1']} ${where(t, v)}`);
}
for (const [type, counter] of [['Creature — Bear', '+1/+1'], ['Artifact — Spacecraft', 'charge']]) {
  const t = base(); mk(t, 0, 'battlefield', SC('Alpha', 'Land')); mk(t, 0, 'battlefield', SC('Alpha', 'Land')); mk(t, 0, 'battlefield', SC('Beta', 'Land'));
  const c = mk(t, 0, 'hand', SC('Thing', type, '', { p: 2, t: 2 }));
  run(t, "You may put a creature or Spacecraft card from your hand onto the battlefield. It enters with X additional +1/+1 counters on it if it's a creature and X additional charge counters on it if it's a Spacecraft, where X is the number of differently named lands you control.", 'Chief Montgomery Scott', () => c.instanceId);
  check(`Scott puts a ${type} with 2 ${counter} counters (two names among three lands)`, where(t, c) === 'battlefield' && c.counters?.[counter] === 2, JSON.stringify(c.counters));
}

done();
