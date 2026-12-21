// Phase 14 batch 62 (agent B): "<instruction> unless <condition>", Brigid's attacking/blocking damage, Arbiter of Knollridge.   node tests/node/b288.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b288-def-${++uid}`;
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
const bf = (t, i) => t.P(i).deck.battlefield;

section('compile');
for (const s of ['sacrifice a permanent unless you gained life this turn.', 'sacrifice it unless an opponent was dealt damage this turn.',
  'Brigid deals 2 damage to each attacking or blocking creature target player controls.', "Each player's life total becomes the highest life total among all players."])
  check(`supported: ${s}`, comp(s).supported, JSON.stringify(comp(s).unsupported));
for (const s of ['sacrifice it unless you pay {2}.', 'sacrifice a permanent unless you discard a card.', 'sacrifice it unless target opponent controls a creature.'])
  check(`not read by this family: ${s}`, !comp(s).effects.some(e => e.noIv), JSON.stringify(comp(s).effects));

section('War Elemental: sacrifice it unless an opponent was dealt damage this turn');
for (const hurt of [false, true]) {
  const t = base(); const w = mk(t, 0, 'battlefield', SC('War Elemental', 'Creature — Elemental', '', { p: 3, t: 3 }));
  if (hurt) queueTriggers(t.game, { type: 'damage-player', playerId: t.P(1).playerId, amount: 2, sourceId: null, controllerId: t.P(0).playerId });
  const r = comp('sacrifice it unless an opponent was dealt damage this turn.');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: w.instanceId, eventCard: w.instanceId });
  check(hurt ? 'opponent dealt damage: stays' : 'no damage: sacrificed', hurt ? bf(t, 0).includes(w) : !bf(t, 0).includes(w));
}
{ // damage to yourself does not count
  const t = base(); const w = mk(t, 0, 'battlefield', SC('War Elemental', 'Creature — Elemental', '', { p: 3, t: 3 }));
  queueTriggers(t.game, { type: 'damage-player', playerId: t.P(0).playerId, amount: 2, sourceId: null, controllerId: t.P(1).playerId });
  const r = comp('sacrifice it unless an opponent was dealt damage this turn.');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: w.instanceId, eventCard: w.instanceId });
  check('only you were damaged: sacrificed', !bf(t, 0).includes(w));
}

section('Tragedy Feaster: sacrifice a permanent unless you gained life this turn');
for (const gained of [false, true]) {
  const t = base(); const a = mk(t, 0, 'battlefield', SC('Rock', 'Artifact'));
  const n0 = bf(t, 0).length;
  if (gained) queueTriggers(t.game, { type: 'life-gained', playerId: t.P(0).playerId, amount: 2, controllerId: t.P(0).playerId });
  const r = comp('sacrifice a permanent unless you gained life this turn.');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: [a.instanceId] });
  check(gained ? 'gained life: nothing sacrificed' : 'no life gained: sacrificed', gained ? bf(t, 0).length === n0 : bf(t, 0).length === n0 - 1 && !bf(t, 0).includes(a));
}

section('Brigid: 2 damage to each attacking or blocking creature target player controls');
{
  const t = base(); const mkc = (i, n) => mk(t, i, 'battlefield', SC(n, 'Creature — Bear', '', { p: 3, t: 5 }));
  const att = mkc(1, 'Att'), blk = mkc(1, 'Blk'), idle = mkc(1, 'Idle'), mine = mkc(0, 'Mine'), src = mkc(0, 'Brigid');
  t.game.combatState = { attackers: [{ instanceId: att.instanceId }], blocks: { x: { assignments: [{ attackerId: mine.instanceId, blockerId: blk.instanceId }] } } };
  const r = comp('Brigid deals 2 damage to each attacking or blocking creature target player controls.');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId, [r.requirements[0].bind]: t.P(1).playerId });
  const dm = c => Number(c.damageMarked || 0);
  check('their attacker and blocker are dealt 2', dm(att) === 2 && dm(blk) === 2, String(dm(att)));
  check('their idle creature and your creatures are not', dm(idle) === 0 && dm(mine) === 0 && dm(src) === 0, `${dm(idle)} ${dm(mine)} ${dm(src)}`);
}

section("Arbiter of Knollridge: each player's life total becomes the highest");
{
  const t = base(); t.P(0).life = 20; t.P(1).life = 33;
  const r = comp("Each player's life total becomes the highest life total among all players.");
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('both at 33', t.P(0).life === 33 && t.P(1).life === 33, `${t.P(0).life} ${t.P(1).life}`);
}
done();
