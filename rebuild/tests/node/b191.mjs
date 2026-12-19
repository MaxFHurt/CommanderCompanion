// Batch 30 agent A readers (effects-b140A.js).  node tests/node/b191.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { definitionFor, applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { castModes } from '../../src/game/casting.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { effectivePower, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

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
const hand = t => t.P(0).deck.hand.length;
const pid = i => t => t.P(i).playerId;
const ctrl = (t, c) => c.controllerId || t.game.players.find(p => (p.deck.battlefield || []).includes(c))?.playerId;
const find = (t, c) => { for (const p of t.game.players) if ((p.deck.battlefield || []).includes(c)) return p.playerId; };

section('Trade the Helm');
{
  const txt = 'Exchange control of target artifact or creature you control and target artifact or creature an opponent controls.';
  const t = base(); const a = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Bear', '', { p: 2, t: 2 })), b = mk(t, 1, 'battlefield', SC('Theirs', 'Artifact'));
  run(t, txt, { b140AmyTarget: a.instanceId, b140AtheirTarget: b.instanceId });
  check('control exchanged', find(t, a) === pid(1)(t) && find(t, b) === pid(0)(t));
  const t2 = base(); const a2 = mk(t2, 0, 'battlefield', SC('Mine', 'Creature — Bear', '', { p: 2, t: 2 })), b2 = mk(t2, 1, 'battlefield', SC('Theirs', 'Artifact'));
  run(t2, txt, { b140AmyTarget: b2.instanceId, b140AtheirTarget: a2.instanceId });
  check('targets the wrong way round: nothing changes', find(t2, a2) === pid(0)(t2) && find(t2, b2) === pid(1)(t2));
  const r = comp(txt); check('two requirements', r.supported && r.requirements.length === 2);
}
section('Join Shields');
{
  const t = base(); const a = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), o = mk(t, 1, 'battlefield', SC('Opp', 'Creature — Bear', '', { p: 2, t: 2 }));
  a.tapped = true; o.tapped = true;
  run(t, 'Untap all creatures you control. They gain hexproof and indestructible until end of turn.');
  const d = c => t.game.cardDefinitions[c.definitionId];
  check('own creature untapped with both keywords', !a.tapped && hasKeyword(a, d(a), 'hexproof', t.game) && hasKeyword(a, d(a), 'indestructible', t.game));
  check('opponent creature untouched', o.tapped && !hasKeyword(o, d(o), 'hexproof', t.game));
}
section('Black Widow / Splinter draws');
{
  const t = base(); const h0 = hand(t), o0 = t.P(1).deck.hand.length;
  run(t, 'You and that player each draw two cards.', { eventPlayer: pid(1)(t) });
  check('both draw two', hand(t) === h0 + 2 && t.P(1).deck.hand.length === o0 + 2);
  const t2 = base(); const h2 = hand(t2), o2 = t2.P(1).deck.hand.length;
  run(t2, 'You and another target player each draw a card.', { b140Aother: pid(1)(t2) });
  check('Splinter: both draw one', hand(t2) === h2 + 1 && t2.P(1).deck.hand.length === o2 + 1);
  const r = comp('You and another target player each draw a card.'); check('the other player is asked as an opponent', r.requirements[0]?.kind === 'player' && r.requirements[0].scope === 'opponent');
}
section('Denethor');
{
  const t = base();
  run(t, 'Target player becomes the monarch. Denethor deals 3 damage to any target.', { b140Amonarch: pid(1)(t), target0: pid(1)(t) }, 'Denethor, Stone Seer');
  check('the chosen player (not the controller) is the monarch', t.P(1).statuses?.includes('Monarch') && !t.P(0).statuses?.includes('Monarch'), JSON.stringify([t.P(0).statuses, t.P(1).statuses]));
  check('3 damage dealt to the target player', t.P(1).life === 37, String(t.P(1).life));
}
section('Living Brain');
{
  const txt = 'Target non-Equipment artifact you control becomes an artifact creature with base power and toughness 3/3 until end of turn. Untap it.';
  const t = base(); const a = mk(t, 0, 'battlefield', SC('Rock', 'Artifact')); a.tapped = true;
  const r = run(t, txt, { target0: a.instanceId });
  check('target scope excludes Equipment', /non-equipment/.test(r.requirements[0].scope));
    check('untapped, a 3/3 creature', !a.tapped && effectivePower(a, definitionFor(t.game, a), t.game) === 3, String(effectivePower(a, definitionFor(t.game, a), t.game)));
}
section('Marton Stromgald');
{
  const name = 'Márton Stromgald';
  const t = base(); const m = mk(t, 0, 'battlefield', SC(name, 'Legendary Creature — Human Knight', '', { p: 3, t: 3 }));
  const x = mk(t, 0, 'battlefield', SC('X', 'Creature — Bear', '', { p: 2, t: 2 })), y = mk(t, 0, 'battlefield', SC('Y', 'Creature — Bear', '', { p: 2, t: 2 })), z = mk(t, 0, 'battlefield', SC('Z', 'Creature — Bear', '', { p: 2, t: 2 }));
  t.game.combatState = { attackers: [m, x, y].map(c => ({ playerId: t.P(0).playerId, instanceId: c.instanceId, defenderId: t.P(1).playerId })), blocks: {}, defenders: [t.P(1).playerId] };
  t.game.phase = 'declare-attackers';
  const r = comp('Other attacking creatures get +1/+1 until end of turn for each attacking creature other than Márton Stromgald.', name);
  check('supported', r.supported);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: m.instanceId });
  check('others attacking get +2 (two other attackers); source and non-attacker unchanged', effectivePower(x, definitionFor(t.game, x), t.game) === 4 && effectivePower(y, definitionFor(t.game, y), t.game) === 4 && effectivePower(m, definitionFor(t.game, m), t.game) === 3 && effectivePower(z, definitionFor(t.game, z), t.game) === 2, [x, y, m, z].map(c => effectivePower(c, t.game.cardDefinitions[c.definitionId], t.game)).join());
  check('a different name stays by hand', !comp('Other attacking creatures get +1/+1 until end of turn for each attacking creature other than Foo.', name).supported);
}
section('Captain America');
{
  const t = base(); const a = mk(t, 0, 'battlefield', SC('A', 'Creature — Bear', '', { p: 2, t: 2 })), b = mk(t, 0, 'battlefield', SC('B', 'Creature — Bear', '', { p: 2, t: 2 }));
  t.game.combatState = { attackers: [{ playerId: t.P(0).playerId, instanceId: a.instanceId, defenderId: t.P(1).playerId }], blocks: {}, defenders: [t.P(1).playerId] };
  t.game.phase = 'declare-attackers';
  run(t, 'Put a +1/+1 counter on each attacking creature. They gain indestructible until end of turn.');
  const d = c => t.game.cardDefinitions[c.definitionId];
  check('attacker gets counter and indestructible', a.counters?.['+1/+1'] === 1 && hasKeyword(a, d(a), 'indestructible', t.game));
  check('non-attacker gets neither', !b.counters?.['+1/+1'] && !hasKeyword(b, d(b), 'indestructible', t.game));
}
section('Replicator');
{
  const t = base(); const tok = mk(t, 0, 'battlefield', SC('Goblin', 'Token Creature — Goblin', '', { p: 1, t: 1 })); tok.token = true;
  const n0 = t.P(0).deck.battlefield.length;
  run(t, "Create a tapped token that's a copy of target token you control.", { target0: tok.instanceId });
  const bf = t.P(0).deck.battlefield;
  check('a new tapped token', bf.length === n0 + 1 && bf[bf.length - 1].tapped === true && bf[bf.length - 1] !== tok);
}
done();
