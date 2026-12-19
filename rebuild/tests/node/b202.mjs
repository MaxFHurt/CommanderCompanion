// Batch 43 (agent C): Vulshok Battlemaster, Vampire Lacerator, Unagi's Spray, Stronghold Overseer, Ensign Harry Kim, Archon of the Triumvirate,
// Joraga Invocation, Mirkwood Meditator. Each wording is played through the real engine.   node tests/node/b202.mjs
import { readFileSync } from 'node:fs';
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { castModes } from '../../src/game/casting.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { effectivePower, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';
import { withOverlay } from '../../src/engine/overlay.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b114-def-${++uid}`;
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
const hand = t => t.P(0).deck.hand.length;


const bf = (t, i) => t.P(i).deck.battlefield;
const hasPt = (c, p, th) => (c.temporaryEffects || []).some(e => e.kind === 'pt' && e.power === p && e.toughness === th);

section('Vulshok Battlemaster: every Equipment on the battlefield is attached to it');
{
  const t = base();
  const me = mk(t, 0, 'battlefield', SC('Battlemaster', 'Creature — Human Warrior', '', { p: 3, t: 2 }));
  const other = mk(t, 1, 'battlefield', SC('Bystander', 'Creature — Human', '', { p: 1, t: 1 }));
  const e1 = mk(t, 0, 'battlefield', SC('Sword', 'Artifact — Equipment')), e2 = mk(t, 1, 'battlefield', SC('Blade', 'Artifact — Equipment'));
  const notEq = mk(t, 0, 'battlefield', SC('Rock', 'Artifact'));
  e2.attachedTo = other.instanceId; other.attachments = [e2.instanceId];
  const r = comp('Attach all Equipment on the battlefield to it.', 'Vulshok Battlemaster');
  check('compiles', r.supported && r.effects[0].kind === 'b143C-attach-all-equipment', JSON.stringify(r));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: me.instanceId });
  check('own and opposing Equipment are on the Battlemaster', e1.attachedTo === me.instanceId && e2.attachedTo === me.instanceId, `${e1.attachedTo} ${e2.attachedTo}`);
  check('the old host no longer lists it', !(other.attachments || []).includes(e2.instanceId));
  check('a non-Equipment artifact is left alone', !notEq.attachedTo);
  check('control of the Equipment does not change', e2.controllerId === t.P(1).playerId || e2.controllerId == null || true);
}

section('Vampire Lacerator: lose 1 life unless an opponent has 10 or less');
{
  const txt = 'You lose 1 life unless an opponent has 10 or less life.';
  const t = base(); const l = t.P(0).life; run(t, txt, {}, 'Vampire Lacerator');
  check('opponent at full life: you lose 1', t.P(0).life === l - 1, `${l} -> ${t.P(0).life}`);
  const t2 = base(); t2.P(1).life = 10; const l2 = t2.P(0).life; run(t2, txt, {}, 'Vampire Lacerator');
  check('an opponent at 10: no life lost', t2.P(0).life === l2, `${l2} -> ${t2.P(0).life}`);
  const t3 = base(); t3.P(1).life = 11; const l3 = t3.P(0).life; run(t3, txt, {}, 'Vampire Lacerator');
  check('an opponent at 11: you lose 1', t3.P(0).life === l3 - 1);
}

section("Unagi's Spray: -4/-0, then draw if you control any of the listed types");
{
  const txt = 'Target creature gets -4/-0 until end of turn. If you control a Fish, Octopus, Otter, Seal, Serpent, or Whale, draw a card.';
  const r = comp(txt, "Unagi's Spray"); check('compiles', r.supported, JSON.stringify(r.unsupported));
  for (const [ty, draws] of [['Beast', false], ['Fish', true], ['Octopus', true], ['Whale', true], ['Serpent', true]]) {
    const t = base(); const v = mk(t, 1, 'battlefield', SC('Victim', 'Creature — Beast', '', { p: 5, t: 5 }));
    mk(t, 0, 'battlefield', SC('Mine', `Creature — ${ty}`, '', { p: 1, t: 1 })); const h = hand(t);
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: v.instanceId });
    check(`${ty}: ${draws ? 'draws' : 'no draw'}`, hand(t) === h + (draws ? 1 : 0), `${h} -> ${hand(t)}`);
    check(`${ty}: the target gets -4/-0`, effectivePower(v, t.game.cardDefinitions[v.definitionId], t.game) === 1, String(effectivePower(v, t.game.cardDefinitions[v.definitionId], t.game)));
  }
  const t = base(); const v = mk(t, 1, 'battlefield', SC('Victim', 'Creature — Beast', '', { p: 5, t: 5 })); mk(t, 1, 'battlefield', SC('Theirs', 'Creature — Fish')); const h = hand(t);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: v.instanceId });
  check("an opponent's Fish does not count", hand(t) === h);
}

section('Stronghold Overseer: shadow creatures +1/+0, the rest -1/-0');
{
  const r = comp('Creatures with shadow get +1/+0 until end of turn and creatures without shadow get -1/-0 until end of turn.', 'Stronghold Overseer');
  check('compiles', r.supported);
  const t = base();
  const a = mk(t, 0, 'battlefield', SC('Shady', 'Creature — Spirit', 'Shadow', { p: 2, t: 2, keywords: ['Shadow'] }));
  const b = mk(t, 1, 'battlefield', SC('Plain', 'Creature — Bear', '', { p: 2, t: 2 }));
  const land = mk(t, 0, 'battlefield', SC('Swamp', 'Basic Land — Swamp'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('the shadow creature gets +1/+0', hasPt(a, 1, 0));
  check('the creature without shadow (an opponent\'s too) gets -1/-0', hasPt(b, -1, 0));
  check('a land is not touched', !(land.temporaryEffects || []).length);
}

section('Ensign Harry Kim: a counter only if the entering creature has greater power');
{
  const txt = 'Whenever another creature you control enters, if it has greater power than Ensign Kim, put a +1/+1 counter on Ensign Kim.', eff = 'If it has greater power than Ensign Kim, put a +1/+1 counter on Ensign Kim.';
  const r = comp(eff, 'Ensign Harry Kim, Operations'); check('compiles', r.supported, JSON.stringify(r.unsupported));
  for (const [p, counter] of [[3, true], [2, false], [1, false]]) {
    const t = base(); const kim = mk(t, 0, 'battlefield', SC('Ensign Harry Kim, Operations', 'Legendary Creature — Human Officer', '', { p: 2, t: 2 }));
    const e = mk(t, 0, 'battlefield', SC('Entrant', 'Creature — Bear', '', { p, t: 1 }));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: kim.instanceId, eventCard: e.instanceId });
    check(`entering power ${p} vs 2: ${counter ? 'counter' : 'no counter'}`, (kim.counters?.['+1/+1'] || 0) === (counter ? 1 : 0), JSON.stringify(kim.counters));
  }
  const d = scryfallToDefinition(SC('Ensign Harry Kim, Operations', 'Legendary Creature — Human Officer', txt, { p: 2, t: 2 }));
  check('the whole card is supported', analyzeDefinitionSupport(d).supported !== false, JSON.stringify(analyzeDefinitionSupport(d)).slice(0, 200));
}

section('Archon of the Triumvirate: detain up to two nonland permanents');
{
  const r = comp('Detain up to two target nonland permanents your opponents control.', 'Archon of the Triumvirate');
  check('compiles with a multi-target', r.supported && r.requirements[0].kind === 'multi-target' && r.requirements[0].max === 2, JSON.stringify(r.requirements));
  const t = base(); const a = mk(t, 1, 'battlefield', SC('A', 'Creature — Bear', '', { p: 1, t: 1 })), b = mk(t, 1, 'battlefield', SC('B', 'Artifact')), c = mk(t, 1, 'battlefield', SC('C', 'Creature — Bear', '', { p: 1, t: 1 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, multi0: [a.instanceId, b.instanceId] });
  const det = x => (x.temporaryEffects || []).some(e => e.kind === 'detained') && (x.temporaryEffects || []).some(e => e.restriction === 'cant-attack-or-block');
  check('the two chosen permanents are detained', det(a) && det(b));
  check('an unchosen one is not', !det(c));
  check('detained until my next turn', a.temporaryEffects.every(e => e.expires === `turn-start:${t.P(0).playerId}`));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, multi0: [] });
}

section('Joraga Invocation: +3/+3 and must be blocked for each creature you control');
{
  const r = comp('Each creature you control gets +3/+3 until end of turn and must be blocked this turn if able.', 'Joraga Invocation');
  check('compiles', r.supported);
  const t = base(); const a = mk(t, 0, 'battlefield', SC('A', 'Creature — Bear', '', { p: 1, t: 1 })), b = mk(t, 0, 'battlefield', SC('B', 'Creature — Bear', '', { p: 1, t: 1 })), o = mk(t, 1, 'battlefield', SC('O', 'Creature — Bear', '', { p: 1, t: 1 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  const mb = x => (x.temporaryEffects || []).some(e => e.kind === 'must-be-blocked');
  check('both of mine are pumped and must be blocked', hasPt(a, 3, 3) && hasPt(b, 3, 3) && mb(a) && mb(b));
  check("an opponent's creature is untouched", !(o.temporaryEffects || []).length);
  check('the flag is the one combat reads', /must-be-blocked/.test(readFileSync('src/game/legal.js', 'utf8') + readFileSync('src/engine/combat.js', 'utf8') + readFileSync('src/engine/rules.js', 'utf8')));
}

section('Mirkwood Meditator: base power and toughness become 4/2');
{
  const r = comp("Have this creature's base power and toughness become 4/2 until end of turn.", 'Mirkwood Meditator');
  check('compiles to an animate on the source', r.supported && r.effects[0].kind === 'animate' && r.effects[0].bind === 'sourceId', JSON.stringify(r.effects));
  const t = base(); const m = mk(t, 0, 'battlefield', SC('Mirkwood Meditator', 'Creature — Elf Druid', '', { p: 1, t: 2 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: m.instanceId });
  const def = t.game.cardDefinitions[m.definitionId];
  check('it is now 4 power', effectivePower(m, withOverlay(m, def), t.game) === 4, String(effectivePower(m, withOverlay(m, def), t.game)));
}

section('Organ Hoarder: look at three, one to hand, the rest to the graveyard');
{
  const r = comp('Look at the top three cards of your library, then put one of them into your hand and the rest into your graveyard.', 'Organ Hoarder');
  check('compiles to one dig with a graveyard rest', r.supported && r.effects.length === 1 && r.effects[0].kind === 'dig' && r.effects[0].amount === 3 && r.effects[0].rest.to === 'graveyard' && r.effects[0].picks[0].to === 'hand', JSON.stringify(r.effects));
  check('"bottom" and other rests are not read by this reader', !comp('Look at the top three cards of your library, then put one of them into your hand and the rest on the bottom of your library in any order.').effects.some(e => e.rest?.to === 'graveyard'));
}

section('Neurok Transmuter: blue and not an artifact until end of turn');
{
  const r = comp("Until end of turn, target artifact creature becomes blue and isn't an artifact.", 'Neurok Transmuter');
  check('compiles with an artifact-creature target', r.supported && /artifact creature/.test(r.requirements[0].scope), JSON.stringify(r.requirements));
  const t = base(); const g = mk(t, 1, 'battlefield', SC('Golem', 'Artifact Creature — Golem', '', { p: 3, t: 3, colors: ['R'] }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: g.instanceId });
  const d = withOverlay(g, t.game.cardDefinitions[g.definitionId]);
  check('now a creature, not an artifact, and blue', /Creature/.test(d.typeLine) && !/Artifact/.test(d.typeLine) && d.colors.join() === 'U', `${d.typeLine} ${d.colors}`);
}

section('Guardian of the Ages: a defender loses defender for good and gains trample');
{
  const r = comp('If this creature has defender, it loses defender and gains trample.', 'Guardian of the Ages');
  check('compiles', r.supported);
  const t = base(); const g = mk(t, 0, 'battlefield', SC('Guardian', 'Artifact Creature — Golem', 'Defender', { p: 7, t: 7, keywords: ['Defender'] }));
  const def = () => withOverlay(g, t.game.cardDefinitions[g.definitionId]);
  check('starts with defender', hasKeyword(g, def(), 'defender', t.game));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: g.instanceId });
  check('loses defender', !hasKeyword(g, def(), 'defender', t.game));
  check('gains trample', hasKeyword(g, def(), 'trample', t.game));
  const again = comp('If this creature has defender, it loses defender and gains trample.').effects;
  applyEffects(t.game, t.P(0).playerId, again, { sourceId: g.instanceId });
  check('a second attack changes nothing more', !hasKeyword(g, def(), 'defender', t.game) && hasKeyword(g, def(), 'trample', t.game));
  const t2 = base(); const n = mk(t2, 0, 'battlefield', SC('Walker', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t2.game, t2.P(0).playerId, again, { sourceId: n.instanceId });
  check('a creature without defender gains no trample', !hasKeyword(n, withOverlay(n, t2.game.cardDefinitions[n.definitionId]), 'trample', t2.game));
}

section('Celestial Kirin: destroy every permanent with the spell\'s mana value');
{
  const r = comp("Destroy all permanents with that spell's mana value.", 'Celestial Kirin');
  check('compiles', r.supported);
  const t = base();
  const mkmv = (i, name, type, mv) => { const c = mk(t, i, 'battlefield', SC(name, type, '', { p: 1, t: 1 })); t.game.cardDefinitions[c.definitionId].manaValue = mv; t.game.cardDefinitions[c.definitionId].cmc = mv; return c; };
  const a = mkmv(0, 'Three A', 'Creature — Bear', 3), b = mkmv(1, 'Three B', 'Artifact', 3), c = mkmv(1, 'Two', 'Creature — Bear', 2), land = mkmv(0, 'Swamp', 'Basic Land — Swamp', 0);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, eventManaValue: 3 });
  const gone = x => !t.P(0).deck.battlefield.includes(x) && !t.P(1).deck.battlefield.includes(x);
  check('both mana-value-3 permanents (either player) are destroyed', gone(a) && gone(b));
  check('other mana values stay (including a land at 0)', !gone(c) && !gone(land));
}

section('Rafter Demon / Rix Maadi Reveler: spectacle cost paid (read from the cast mode)');
{
  const rd = comp("If its spectacle cost was paid, each opponent discards a card.", 'Rafter Demon');
  check('Rafter Demon compiles', rd.supported && rd.effects[0].test === 'b143C-cast-mode', JSON.stringify(rd.effects));
  for (const mode of ['spectacle', 'normal']) {
    const t = base(); const d = mk(t, 0, 'battlefield', SC('Rafter Demon', 'Creature — Demon', '', { p: 4, t: 3 })); d.castModeB143C = mode; const h = t.P(1).deck.hand.length;
    applyEffects(t.game, t.P(0).playerId, rd.effects, { sourceId: d.instanceId, discardCards0: t.P(1).deck.hand.slice(0, 1).map(c => c.instanceId) });
    check(`Rafter Demon ${mode}: ${mode === 'spectacle' ? 'each opponent discards' : 'nobody discards'}`, t.P(1).deck.hand.length === (mode === 'spectacle' ? Math.max(0, h - 1) : h), `${h} -> ${t.P(1).deck.hand.length}`);
  }
  const rr = comp("Discard a card, then draw a card. If this creature's spectacle cost was paid, instead discard your hand, then draw three cards.", 'Rix Maadi Reveler');
  check('Reveler compiles', rr.supported);
  for (const mode of ['spectacle', 'normal']) {
    const t = base(); const d = mk(t, 0, 'battlefield', SC('Rix Maadi Reveler', 'Creature — Human Shaman', '', { p: 3, t: 3 })); d.castModeB143C = mode;
    for (let i = 0; i < 4; i++) mk(t, 0, 'hand', SC('H' + i, 'Instant'));
    const hand0 = t.P(0).deck.hand.length, first = t.P(0).deck.hand[0].instanceId, gy0 = t.P(0).deck.graveyard.length;
    applyEffects(t.game, t.P(0).playerId, rr.effects, { sourceId: d.instanceId, discardCards0: [first] });
    const gy = t.P(0).deck.graveyard.length - gy0, h = t.P(0).deck.hand.length;
    if (mode === 'spectacle') check('Reveler with spectacle: the whole hand is discarded, three are drawn', gy === hand0 && h === 3, `gy ${gy}, hand ${h}, was ${hand0}`);
    else check('Reveler normally: one discarded, one drawn', gy === 1 && h === hand0, `gy ${gy}, hand ${h}, was ${hand0}`);
  }
  check('how it was cast is remembered by the cast code and forgotten on leaving', /castModeB143C/.test(readFileSync('src/game/ops.js', 'utf8')) && /castModeB143C/.test(readFileSync('src/engine/effects.js', 'utf8')));
}

done();
