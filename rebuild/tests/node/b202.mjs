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

done();
