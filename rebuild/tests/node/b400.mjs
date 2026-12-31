// Phase 14 batch 99 (agent A): wordings in effects-b209A.js.   node tests/node/b400.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, locateCardInGame } from '../../src/engine/effects.js';
import { gatherB200C } from '../../src/engine/effects-b200C.js';
import { gnostroB209A } from '../../src/engine/effects-b209A.js';
import { effectivePower, cardHasKeyword } from '../../src/engine/combat.js';
import { triggerBindings } from '../../src/game/ops.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { parseActivatedAbilities, validatePlay } from '../../src/engine/rules.js';
import { counterCount } from '../../src/engine/replacements.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.mv || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b400-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone === 'library' ? 'hand' : zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  if (zone === 'library') { const h = t.P(i).deck.hand; h.splice(h.indexOf(c), 1); c.zone = 'library'; t.P(i).deck.remainingLibrary.unshift(c); }
  return c;
}
function base() {
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  t.game.turnNumber = 5;
  return t;
}
const bear = (t, i, p = 2, tough = p, zone = 'battlefield', extra = '') => mk(t, i, zone, SC('Bear', 'Creature — Bear', extra, { p: String(p), t: String(tough), mv: 2 }));
const at = (t, c) => locateCardInGame(t.game, c.instanceId)?.zone;
const def = (t, c) => t.game.cardDefinitions[c.definitionId];
const run = (t, name, text, bindings = {}, who = 0) => {
  const r = compileEffectText(text, { sourceName: name });
  if (!r.supported) throw new Error(`${name}: not supported ${JSON.stringify(r.unsupported)}`);
  applyEffects(t.game, t.P(who).playerId, r.effects, bindings);
  return r;
};
const util = { defOf: (g, c) => g.cardDefinitions[c.definitionId], cardOption: (g, c) => ({ id: c.instanceId }) };

const LINE = 'If a spell or ability an opponent controls causes you to discard this card, put it onto the battlefield instead of putting it into your graveyard.';
const CARDS = [
  ['Obstinate Baloth', 'Creature — Beast', `When this creature enters, you gain 4 life.\n${LINE}`],
  ['Loxodon Smiter', 'Creature — Elephant Soldier', `This spell can't be countered.\n${LINE}`],
  ['Wilt-Leaf Liege', 'Creature — Elf Knight', `Other green creatures you control get +1/+1.\nOther white creatures you control get +1/+1.\n${LINE}`],
  ['Dodecapod', 'Artifact Creature — Golem', 'If a spell or ability an opponent controls causes you to discard this card, put it onto the battlefield with two +1/+1 counters on it instead of putting it into your graveyard.'],
  ['Nullhide Ferox', 'Creature — Beast', `Hexproof\nYou can't cast noncreature spells.\n{2}: This creature loses all abilities until end of turn. Any player may activate this ability.\n${LINE}`],
  ['Silumgar Scavenger', 'Creature — Zombie Bird', 'Flying\nExploit (When this creature enters, you may sacrifice a creature.)\nWhenever another creature you control dies, put a +1/+1 counter on this creature. It gains haste until end of turn if it exploited that creature.'],
  ['Prairie Dog', 'Creature — Squirrel', "Lifelink\nAt the beginning of your end step, if you haven't cast a spell from your hand this turn, put a +1/+1 counter on this creature.\n{4}{W}: Until end of turn, if you would put one or more +1/+1 counters on a creature you control, put that many plus one +1/+1 counters on it instead."],
  ['Gnostro, Voice of the Crags', 'Legendary Creature — Chimera', "{T}: Choose one. X is the number of spells you've cast this turn.\n• Scry X.\n• Gnostro deals X damage to target creature.\n• You gain X life."],
  ['Foul-Tongue Invocation', 'Instant', 'As an additional cost to cast this spell, you may reveal a Dragon card from your hand.\nTarget player sacrifices a creature of their choice. If you revealed a Dragon card or controlled a Dragon as you cast this spell, you gain 4 life.'],
  ['Spiritualize', 'Instant', 'Until end of turn, whenever target creature deals damage, you gain that much life.\nDraw a card.'],
  ['Earthbind', 'Enchantment — Aura', 'Enchant creature\nWhen this Aura enters, if enchanted creature has flying, this Aura deals 2 damage to that creature and this Aura gains "Enchanted creature loses flying."'],
  ['Ovinomancer', 'Creature — Human Wizard', "When this creature enters, sacrifice it unless you return three basic lands you control to their owner's hand."],
  ['Polygraph Orb', 'Artifact', '{2}, {T}, Collect evidence 3: Each opponent loses 3 life unless they discard a card or sacrifice a creature.'],
  ['H.M.S. Bounty, Unlikely Timeship', 'Legendary Artifact — Spacecraft', "Whenever H.M.S. Bounty deals combat damage to a player, draw a card. If you control a Whale and haven't begun an extra turn this game, take an extra turn after this one."],
  ['Nightcreep', 'Instant', 'Until end of turn, all creatures become black and all lands become Swamps.'],
  ['Spoils of the Vault', 'Instant', 'Choose a card name. Reveal cards from the top of your library until you reveal a card with that name, then put that card into your hand. Exile all other cards revealed this way, and you lose 1 life for each of the exiled cards.'],
  ['Magus of the Mind', 'Creature — Human Wizard', '{U}, {T}, Sacrifice this creature: Shuffle your library, then exile the top X cards, where X is one plus the number of spells cast this turn. Until end of turn, you may play lands and cast spells from among cards exiled this way without paying their mana costs.'],
];
const text = name => CARDS.find(c => c[0] === name)[2];
section('every card reads as automatic');
for (const [name, type, t] of CARDS) {
  const r = analyzeDefinitionSupport(scryfallToDefinition(SC(name, type, t, { p: '1', t: '1' })));
  const bad = JSON.stringify(/Instant|Sorcery/.test(type) ? [r.spell] : [r.triggers, r.activated]).match(/"supported":false[^}]{0,300}/);
  check(`${name} is fully read`, !bad, bad?.[0]);
}
{
  const r = analyzeDefinitionSupport(scryfallToDefinition(SC('Obstinate Baloth', 'Creature — Beast', text('Obstinate Baloth'), { p: '4', t: '4' })));
  check('the discard line is not part of the enters trigger', r.triggers.length === 1 && r.triggers[0].effect === 'you gain 4 life.' && !r.unsupported.length, JSON.stringify(r.unsupported));
}

section('discard replacement');
for (const [name, type, t] of CARDS.slice(0, 5)) {
  const g = base(); const c = mk(g, 0, 'hand', SC(name, type, t, { p: '3', t: '3' }));
  const events = [];
  applyEffects(g.game, g.P(1).playerId, [{ kind: 'discard-hand', scope: 'player', playerId: g.P(0).playerId }], { onEvent: e => events.push(e) });
  check(`${name}: an opponent's discard puts it onto the battlefield`, at(g, c) === 'battlefield', at(g, c));
  check(`${name}: it was still discarded, and it entered`, events.some(e => e.type === 'discard' && e.sourceId === c.instanceId && e.replacedB209A) && events.some(e => e.type === 'enters-battlefield' && e.sourceId === c.instanceId), events.map(e => e.type).join());
  if (name === 'Dodecapod') check('Dodecapod enters with two +1/+1 counters', c.counters?.['+1/+1'] === 2);
  const own = base(); const d = mk(own, 0, 'hand', SC(name, type, t, { p: '3', t: '3' }));
  applyEffects(own.game, own.P(0).playerId, [{ kind: 'discard-hand', scope: 'you' }], {});
  check(`${name}: your own discard goes to the graveyard`, at(own, d) === 'graveyard', at(own, d));
}
{
  const g = base(); mk(g, 0, 'battlefield', SC('Nullhide Ferox', 'Creature — Beast', text('Nullhide Ferox'), { p: '6', t: '6' }));
  g.game.phase = 'precombat-main'; g.game.activePlayerId = g.P(0).playerId;
  const try_ = type => { const c = mk(g, 0, 'hand', SC('X', type)); return validatePlay({ game: g.game, player: g.P(0), definition: def(g, c), instance: c, definitions: new Map(Object.entries(g.game.cardDefinitions)) }); };
  const reasons = r => JSON.stringify(r.reasons || r);
  check('Ferox: a noncreature spell is refused', /noncreature/.test(reasons(try_('Sorcery'))));
  check('Ferox: a creature spell is not', !/noncreature/.test(reasons(try_('Creature — Bear'))));
}

section('Silumgar Scavenger');
for (const exploited of [true, false]) {
  const g = base(); const s = mk(g, 0, 'battlefield', SC('Silumgar Scavenger', 'Creature — Zombie Bird', 'Flying', { p: '2', t: '3' })); const v = bear(g, 0);
  if (exploited) queueTriggers(g.game, { type: 'exploited', sourceId: s.instanceId, controllerId: g.P(0).playerId, playerId: g.P(0).playerId, sacrificedId: v.instanceId });
  run(g, 'Silumgar Scavenger', 'put a +1/+1 counter on this creature. It gains haste until end of turn if it exploited that creature.', { sourceId: s.instanceId, eventCard: v.instanceId });
  check(`counter; haste ${exploited ? 'because it exploited it' : 'not otherwise'}`, s.counters?.['+1/+1'] === 1 && cardHasKeyword(s, def(g, s), 'haste', g.game) === exploited);
}

section('Prairie Dog');
{
  const g = base(); const me = g.P(0).playerId;
  check('before: 1 counter is 1', counterCount(g.game, me, '+1/+1', 1) === 1);
  run(g, 'Prairie Dog', 'Until end of turn, if you would put one or more +1/+1 counters on a creature you control, put that many plus one +1/+1 counters on it instead.');
  const b = bear(g, 0);
  run(g, 'Test', 'Put two +1/+1 counters on target creature.', { target0: b.instanceId });
  check('two become three', b.counters?.['+1/+1'] === 3, JSON.stringify(b.counters));
  check('not for an opponent, not other counters', counterCount(g.game, g.P(1).playerId, '+1/+1', 1) === 1 && counterCount(g.game, me, 'charge', 1) === 1);
  g.game.turnNumber++;
  check('gone next turn', counterCount(g.game, me, '+1/+1', 1) === 1);
}

section('Gnostro');
{
  const d = scryfallToDefinition(SC('Gnostro, Voice of the Crags', 'Legendary Creature — Chimera', text('Gnostro, Voice of the Crags'), { p: '3', t: '3' }));
  const a = parseActivatedAbilities(d)[0];
  check('three modes with X defined', a.modes.length === 3 && a.modes.every(m => /where X is the number of spells/.test(m)) && a.modeCount === 'one', JSON.stringify(a.modes));
  const g = base(); g.P(0).counters = { ...g.P(0).counters, castThisTurn: [{ typeLine: 'Instant' }, { typeLine: 'Creature' }] };
  const life = g.P(0).life, v = bear(g, 1);
  run(g, 'Gnostro, Voice of the Crags', a.modes[2]);
  check('gain 2 life', g.P(0).life === life + 2);
  run(g, 'Gnostro, Voice of the Crags', a.modes[1], { target0: v.instanceId });
  check('2 damage kills a 2/2', at(g, v) === 'graveyard');
  check('other text is untouched', gnostroB209A('Choose one —\n• Scry 1.') === 'Choose one —\n• Scry 1.');
}

section('Foul-Tongue Invocation');
for (const dragon of [true, false]) {
  const g = base(); const v = bear(g, 1); const life = g.P(0).life;
  run(g, 'Foul-Tongue Invocation', text('Foul-Tongue Invocation'), { player0: g.P(1).playerId, cards1: [v.instanceId], ...(dragon ? { revealedDragonB198B: true } : {}) });
  check(`sacrificed; ${dragon ? '4 life' : 'no life without a Dragon'}`, at(g, v) === 'graveyard' && g.P(0).life === life + (dragon ? 4 : 0), `${at(g, v)} ${g.P(0).life - life}`);
}

section('Spiritualize');
{
  const g = base(); const v = bear(g, 1, 3); const life = g.P(0).life; const h = g.P(0).deck.hand.length;
  run(g, 'Spiritualize', text('Spiritualize'), { target0: v.instanceId });
  check('draws a card', g.P(0).deck.hand.length === h + 1);
  queueTriggers(g.game, { type: 'damage-player', sourceId: v.instanceId, playerId: g.P(0).playerId, amount: 3, controllerId: g.P(1).playerId });
  const row = (g.game.pendingTriggers || []).find(x => x.compiled?.effects?.[0]?.kind === 'life');
  check('a trigger for the damage', !!row, JSON.stringify(g.game.pendingTriggers?.map(x => x.abilityText)));
  if (row) applyEffects(g.game, row.controllerId, row.compiled.effects, { ...triggerBindings(g.game, row) });
  check('you (the caster) gain 3', g.P(0).life === life + 3, `${g.P(0).life - life}`);
}

section('Earthbind');
for (const flying of [true, false]) {
  const g = base(); const v = bear(g, 1, 3, 3, 'battlefield', flying ? 'Flying' : ''); const aura = mk(g, 0, 'battlefield', SC('Earthbind', 'Enchantment — Aura', text('Earthbind'))); aura.attachedTo = v.instanceId;
  run(g, 'Earthbind', 'if enchanted creature has flying, this Aura deals 2 damage to that creature and this Aura gains "Enchanted creature loses flying."', { sourceId: aura.instanceId });
  if (flying) {
    check('2 damage and it loses flying', v.damageMarked === 2 && !cardHasKeyword(v, def(g, v), 'flying', g.game), `${v.damageMarked}`);
    moveCard(g.game, aura.instanceId, 'graveyard', {});
    check('flying returns when the Aura leaves', cardHasKeyword(v, def(g, v), 'flying', g.game) && !aura.textB209A);
  } else check('no flying: nothing happens', !v.damageMarked && !aura.textB209A);
}

section('Ovinomancer');
for (const yes of [true, false]) {
  const g = base(); const o = bear(g, 0, 0, 1); const lands = [1, 2, 3].map(() => mk(g, 0, 'battlefield', SC('Island', 'Basic Land — Island')));
  run(g, 'Ovinomancer', text('Ovinomancer').replace('When this creature enters, ', ''), { sourceId: o.instanceId, sacUnlessYes: yes, sacUnlessCards: lands.map(c => c.instanceId) });
  check(yes ? 'three lands returned, it stays' : 'declined: sacrificed', yes ? at(g, o) === 'battlefield' && lands.every(c => at(g, c) === 'hand') : at(g, o) === 'graveyard' && lands.every(c => at(g, c) === 'battlefield'));
}

section('Polygraph Orb');
{
  const g = base(); const v = bear(g, 1); const life = g.P(1).life;
  run(g, 'Polygraph Orb', 'Each opponent loses 3 life unless they discard a card or sacrifice a creature.', { unlessB157B: { [g.P(1).playerId]: { mode: 'sacrifice', id: v.instanceId } } });
  check('sacrificing avoids the loss', at(g, v) === 'graveyard' && g.P(1).life === life);
  run(g, 'Polygraph Orb', 'Each opponent loses 3 life unless they discard a card or sacrifice a creature.', { unlessB157B: { [g.P(1).playerId]: { mode: 'life' } } });
  check('or lose 3', g.P(1).life === life - 3);
}
for (const enough of [true, false]) {
  const g = base(); const orb = mk(g, 0, 'battlefield', SC('Polygraph Orb', 'Artifact', text('Polygraph Orb')));
  const a = bear(g, 0, 1, 1, 'graveyard'), b = enough ? bear(g, 0, 1, 1, 'graveyard') : null;
  for (let i = 0; i < 2; i++) mk(g, 0, 'battlefield', SC('Island', 'Basic Land — Island', '({T}: Add {U}.)'));
  g.game.phase = 'precombat-main'; g.game.activePlayerId = g.P(0).playerId; g.game.priorityPlayerId = g.P(0).playerId;
  const ab = parseActivatedAbilities(def(g, orb))[0];
  let r = g.ctl.dispatch({ type: 'activate', instanceId: orb.instanceId, abilityId: ab.id }, g.as(0));
  for (let i = 0; i < 6 && g.game.flow.op?.decision; i++) {
    const d = g.game.flow.op.decision;
    const value = /evidence/i.test(d.prompt || '') ? d.options.map(o => o.id) : undefined;
    if (value === undefined) break;
    r = g.ctl.dispatch({ type: 'answer', key: d.key, value }, g.as(0));
  }
  if (enough) check('activating exiles the evidence', r.ok && at(g, a) === 'exile' && at(g, b) === 'exile' && orb.tapped, `${r.error} ${at(g, a)} ${at(g, b)} ${g.game.flow.op?.decision?.prompt}`);
  else check('without enough evidence it cannot be activated', !r.ok && at(g, a) === 'graveyard' && !orb.tapped, `${r.ok} ${r.error}`);
}

section('H.M.S. Bounty');
for (const [whale, begun] of [[true, false], [false, false], [true, true]]) {
  const g = base(); if (whale) mk(g, 0, 'battlefield', SC('Wally', 'Creature — Whale', '', { p: '5', t: '5' })); g.P(0).begunExtraTurnB209A = begun;
  const h = g.P(0).deck.hand.length;
  run(g, 'H.M.S. Bounty, Unlikely Timeship', "draw a card. If you control a Whale and haven't begun an extra turn this game, take an extra turn after this one.");
  check(`draw; extra turn only with a Whale and none begun (${whale}, ${begun})`, g.P(0).deck.hand.length === h + 1 && (g.game.extraTurnQueue || []).length === (whale && !begun ? 1 : 0));
}

section('Nightcreep');
{
  const g = base(); const v = bear(g, 1); const l = mk(g, 1, 'battlefield', SC('Island', 'Basic Land — Island'));
  run(g, 'Nightcreep', text('Nightcreep'));
  check('effects on creature and land', v.temporaryEffects?.some(e => e.kind === 'animate' && e.colors?.[0] === 'B' && e.expires === 'cleanup') && l.temporaryEffects?.some(e => e.kind === 'land-type' && e.types[0] === 'Swamp' && e.set));
}

section('Spoils of the Vault');
{
  const g = base(); const want = mk(g, 0, 'library', SC('Wanted', 'Sorcery')); const two = bear(g, 0, 2, 2, 'library'), one = bear(g, 0, 2, 2, 'library');
  const r = compileEffectText(text('Spoils of the Vault'), { sourceName: 'Spoils of the Vault' }); const b = {};
  gatherB200C(g.game, { player: g.P(0), source: null }, r.requirements[0], b, () => 'Wanted', 'k', 'Spoils', {}, util);
  const life = g.P(0).life;
  applyEffects(g.game, g.P(0).playerId, r.effects, b);
  check('found: to hand, two exiled, lose 2', at(g, want) === 'hand' && at(g, one) === 'exile' && at(g, two) === 'exile' && g.P(0).life === life - 2, `${at(g, want)} ${g.P(0).life - life}`);
}

section('Magus of the Mind');
{
  const g = base(); g.P(0).counters = { ...g.P(0).counters, castThisTurn: [{ typeLine: 'Instant' }] }; g.P(1).counters = { ...g.P(1).counters, castThisTurn: [{ typeLine: 'Instant' }] };
  run(g, 'Magus of the Mind', 'Shuffle your library, then exile the top X cards, where X is one plus the number of spells cast this turn. Until end of turn, you may play lands and cast spells from among cards exiled as a cost without paying their mana costs.');
  const ex = g.P(0).deck.exile;
  check('three cards exiled, free to play this turn', ex.length === 3 && ex.every(c => c.playPermission?.free && c.playPermission.until === 'turn' && c.playPermission.playerId === g.P(0).playerId), `${ex.length}`);
}

done();
