// Phase 14 batch 67 (agent C): Silent Assassin, Molten Firebird, conditional self-flash (Swift Reckoning, Fated Clash, Scarring Memories).   node tests/node/b304.mjs
// condition true and false (or with a known count) and checks the outcome.   node tests/node/b114.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard } from '../../src/engine/effects.js';
import { validatePlay } from '../../src/engine/rules.js';
import { settle } from '../../src/game/flow.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { castModes } from '../../src/game/casting.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { effectivePower, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b304-def-${++uid}`;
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
const PID = t => t.P(0).playerId;
const bf = (t, i) => t.P(i).deck.battlefield;
const gy = (t, i) => t.P(i).deck.graveyard;

section('Silent Assassin: destroy target blocking creature at end of combat');
{
  const txt = 'Destroy target blocking creature at end of combat.';
  const r = comp(txt, 'Silent Assassin'); check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r));
  check('a delayed end-of-combat destroy and one target', r.effects.length === 1 && r.effects[0].kind === 'delay' && r.effects[0].when.event === 'end-combat' && r.requirements.length === 1 && /blocking/.test(r.requirements[0].scope), JSON.stringify(r));
  const t = base();
  const blk = mk(t, 1, 'battlefield', SC('Wall', 'Creature — Wall', '', { p: 0, t: 4 })); blk.blocking = true;
  const idle = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, [r.requirements[0].bind]: blk.instanceId, onEvent: e => queueTriggers(t.game, e) });
  check('not destroyed at once', bf(t, 1).includes(blk));
  check('a delayed trigger is waiting', (t.game.delayedTriggers || []).length === 1);
  const rows = queueTriggers(t.game, { type: 'end-combat', playerId: PID(t) });
  check('end of combat fires it', rows.length === 1, String(rows.length));
  for (const row of rows) applyEffects(t.game, row.controllerId, row.compiled.effects, { sourceId: null });
  check('the blocker is destroyed', !bf(t, 1).includes(blk) && gy(t, 1).includes(blk));
  check('another creature is untouched', bf(t, 1).includes(idle));
}
{ // it left combat before the end: still destroyed ("at end of combat" destroys the chosen creature whatever it does meanwhile)
  const t = base(); const r = comp('Destroy target attacking creature at end of combat.', 'X');
  check('attacking wording compiles too', r.supported && r.effects[0]?.kind === 'delay', JSON.stringify(r));
}

section('Molten Firebird / Ivory Gargoyle: return at the next end step and skip your next draw step');
{
  const txt = "return it to the battlefield under its owner's control at the beginning of the next end step and you skip your next draw step.";
  const r = comp(txt, 'Molten Firebird'); check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r));
  const t = base();
  const c = mk(t, 0, 'graveyard', SC('Molten Firebird', 'Creature — Phoenix', '', { p: 4, t: 3 }));
  applyEffects(t.game, PID(t), r.effects, { sourceId: c.instanceId, eventCard: c.instanceId });
  check('it waits in the graveyard', gy(t, 0).includes(c) && (t.game.delayedTriggers || []).length === 1);
  check('the draw skip is remembered', t.P(0).skipNextDraw === 1 && !t.P(1).skipNextDraw);
  const rows = queueTriggers(t.game, { type: 'end-step', playerId: PID(t) });
  check('the end step returns it', rows.length === 1, String(rows.length));
  for (const row of rows) applyEffects(t.game, row.controllerId, row.compiled.effects, { sourceId: null });
  check('it is back on the battlefield', bf(t, 0).includes(c));
  // the next draw step is skipped, the one after is not
  const t2 = base(); t2.P(0).skipNextDraw = 1; t2.game.turnNumber = 3;
  t2.game.activePlayerId = PID(t2); t2.game.phase = 'upkeep'; t2.P(0).confirmations = { ...(t2.P(0).confirmations || {}), draw: false };
  const h0 = hand(t2); settle(t2.game);
  check('no card is drawn in the skipped draw step', hand(t2) === h0 && !t2.P(0).skipNextDraw, `${h0} -> ${hand(t2)} skip=${t2.P(0).skipNextDraw}`);
  check('the turn moved on to the main phase', t2.game.phase === 'precombat-main', t2.game.phase);
  const t3 = base(); t3.game.turnNumber = 3; t3.game.activePlayerId = PID(t3); t3.game.phase = 'upkeep'; t3.P(0).confirmations = { ...(t3.P(0).confirmations || {}), draw: false };
  const h3 = hand(t3); settle(t3.game);
  check('without the skip the card is drawn', hand(t3) === h3 + 1, `${h3} -> ${hand(t3)}`);
}

section('conditional self-flash: checked when the spell is cast');
{
  const swift = scryfallToDefinition(SC('Swift Reckoning', 'Sorcery', 'Spell mastery — If there are two or more instant and/or sorcery cards in your graveyard, you may cast this spell as though it had flash. (You may cast it any time you could cast an instant.)\nDestroy target tapped creature.'));
  const clash = scryfallToDefinition(SC('Fated Clash', 'Sorcery', 'You may cast this spell as though it had flash if a creature is attacking and a creature is blocking.\nTarget creature you control and target creature an opponent controls each gain indestructible until end of turn. Then destroy all creatures.'));
  const scar = scryfallToDefinition(SC('Scarring Memories', 'Sorcery', 'You may cast this spell as though it had flash if you control an attacking legendary creature.\nTarget opponent sacrifices a creature of their choice, discards a card, and loses 3 life.'));
  const plain = scryfallToDefinition(SC('Plain Sorcery', 'Sorcery', 'Draw a card.'));
  const t = base(); t.game.phase = 'declare-blockers'; t.game.activePlayerId = t.P(1).playerId;   // an opponent's turn
  const can = d => validatePlay({ game: t.game, player: t.P(0), definition: d, instance: null, kind: 'cast' }).reasons.every(r => !/normally requires your own main phase/i.test(r));
  check('no flash without the state: Swift Reckoning', !can(swift));
  check('no flash without the state: Fated Clash', !can(clash));
  check('no flash without the state: Scarring Memories', !can(scar));
  check('a plain sorcery is never instant speed', !can(plain));
  mk(t, 0, 'graveyard', SC('Bolt', 'Instant', ''));
  check('one instant in the graveyard is not enough', !can(swift));
  mk(t, 0, 'graveyard', SC('Divination', 'Sorcery', ''));
  check('two instants/sorceries: Swift Reckoning has flash', can(swift));
  const att = mk(t, 1, 'battlefield', SC('Raider', 'Creature — Human', '', { p: 2, t: 2 })); att.attacking = true;
  check('an attacker alone: Fated Clash still not', !can(clash));
  const blk = mk(t, 0, 'battlefield', SC('Wall', 'Creature — Wall', '', { p: 0, t: 4 })); blk.blocking = true;
  check('an attacker and a blocker: Fated Clash has flash', can(clash));
  check('an attacking creature of the opponent is not "you control": Scarring Memories not', !can(scar));
  const t2 = base(); t2.game.phase = 'declare-attackers'; t2.game.activePlayerId = PID(t2);
  const can2 = d => validatePlay({ game: t2.game, player: t2.P(0), definition: d, instance: null, kind: 'cast' }).reasons.every(r => !/normally requires your own main phase/i.test(r));
  t2.game.stack = [{ id: 's', kind: 'spell' }];
  const leg = mk(t2, 0, 'battlefield', SC('Hero', 'Legendary Creature — Human', '', { p: 2, t: 2 })); leg.attacking = true;
  check('your attacking legendary creature: Scarring Memories has flash', can2(scar));
  leg.attacking = false;
  check('not attacking any more: no flash', !can2(scar));
  const nl = mk(t2, 0, 'battlefield', SC('Grunt', 'Creature — Human', '', { p: 2, t: 2 })); nl.attacking = true;
  check('a nonlegendary attacker does not count', !can2(scar));
  // the spell text itself reads (without the flash line)
  for (const [nm, d] of [['Swift Reckoning', swift], ['Scarring Memories', scar]]) { const r = comp(d.oracleText, nm); check(`${nm}: text compiles`, r.supported && !r.unsupported.length, JSON.stringify(r)); }
  check('Swift Reckoning: destroys a target tapped creature', JSON.stringify(comp(swift.oracleText, 'Swift Reckoning').effects).includes('destroy'));
}
done();
