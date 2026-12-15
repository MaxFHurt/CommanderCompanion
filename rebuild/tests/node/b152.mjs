// Phase 14 batch 17, agent A (rules long tail, effects-b127A.js): damage shields (Endure, Kitsune Palliator, Samite Censer-Bearer,
// Decorated Griffin, Luminesce, Radiant Kavu, Godtoucher, Leap of Faith), Ethereal Ambush, Disarm, Strip Bare, Treefolk Mystic,
// Counterintelligence, Grip of Desolation, Leeches, Rag Man. Each wording is played through the real engine, with a negative case
// where it matters.   node tests/node/b152.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, definitionFor } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { resolveCombat } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `q${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.mv ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b152-def-${++uid}`;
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
const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
const PID = (t, i = 0) => t.P(i).playerId;
const run = (t, text, bindings = {}, name, who = 0) => { const r = comp(text, name); applyEffects(t.game, PID(t, who), r.effects, { sourceId: null, ...bindings }); return r; };
const dmg = (t, bind, amount, bindings = {}) => applyEffects(t.game, PID(t, 1), [{ kind: 'damage', amount, bind: 'dmgT', sourceName: 'Burn' }], { sourceId: null, ...bindings, dmgT: bind });
const life = (t, i) => t.P(i).life;
function combat(t, attackers, att = 1, dfd = 0) {
  t.game.combatState = { attackers: attackers.map(a => ({ instanceId: a.instanceId, playerId: PID(t, att), defenderId: PID(t, dfd), targetId: null })), blocks: {} };
  t.game.activePlayerId = PID(t, att);
  for (const a of attackers) a.attacking = PID(t, dfd);
  return resolveCombat(t.game, { attackerPlayerId: PID(t, att) });
}
const inGy = (t, i, c) => t.P(i).deck.graveyard.some(x => x.instanceId === c.instanceId);
const onBf = (t, i, c) => t.P(i).deck.battlefield.some(x => x.instanceId === c.instanceId);

section('Endure: you and permanents you control');
{
  const r = comp('Prevent all damage that would be dealt to you and permanents you control this turn.', 'Endure');
  check('reads', r.supported && r.effects.length === 1 && r.effects[0].kind === 'b127A-prevent', JSON.stringify(r));
  const t = base();
  const mine = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Bear', '', { p: 2, t: 2 })), theirs = mk(t, 1, 'battlefield', SC('Theirs', 'Creature — Bear', '', { p: 2, t: 2 }));
  run(t, 'Prevent all damage that would be dealt to you and permanents you control this turn.');
  const l0 = life(t, 0), l1 = life(t, 1);
  dmg(t, PID(t, 0), 5); dmg(t, mine.instanceId, 5); dmg(t, PID(t, 1), 3); dmg(t, theirs.instanceId, 5);
  check('no damage to me or my creature', life(t, 0) === l0 && onBf(t, 0, mine), `${life(t, 0)} ${onBf(t, 0, mine)}`);
  check('the opponent and their creature are not protected', life(t, 1) === l1 - 3 && inGy(t, 1, theirs), `${life(t, 1)}`);
  const t2 = base(); const m2 = mk(t2, 0, 'battlefield', SC('Mine', 'Creature — Bear', '', { p: 2, t: 2 }));
  dmg(t2, m2.instanceId, 5);
  check('without the spell the creature dies', inGy(t2, 0, m2));
}

section('Kitsune Palliator / Samite Censer-Bearer: the next 1 damage to each');
{
  const r = comp('Prevent the next 1 damage that would be dealt to each creature and each player this turn.', 'Kitsune Palliator');
  check('Palliator reads', r.supported && r.effects[0].kind === 'b127A-prevent' && r.effects[0].amount === 1, JSON.stringify(r));
  const t = base();
  const a = mk(t, 0, 'battlefield', SC('A', 'Creature — Bear', '', { p: 2, t: 3 })), b = mk(t, 1, 'battlefield', SC('B', 'Creature — Bear', '', { p: 2, t: 3 }));
  run(t, 'Prevent the next 1 damage that would be dealt to each creature and each player this turn.');
  const l0 = life(t, 0), l1 = life(t, 1);
  dmg(t, PID(t, 0), 3); dmg(t, PID(t, 1), 1); dmg(t, a.instanceId, 3); dmg(t, b.instanceId, 1);
  check('each player prevents 1 of the first damage', life(t, 0) === l0 - 2 && life(t, 1) === l1, `${life(t, 0)} ${life(t, 1)}`);
  check('creature A took 2 (survives toughness 3), B took none', onBf(t, 0, a) && Number(a.damageMarked || 0) === 2 && Number(b.damageMarked || 0) === 0, `${a.damageMarked} ${b.damageMarked}`);
  dmg(t, PID(t, 0), 3);
  check('the shield is used up: the second hit is not reduced', life(t, 0) === l0 - 5, `${life(t, 0)}`);
}
{
  const r = comp('Prevent the next 1 damage that would be dealt to each creature you control this turn.', 'Samite Censer-Bearer');
  check('Censer-Bearer reads', r.supported && r.effects[0].mode === 'each-your-creature', JSON.stringify(r));
  const t = base();
  const a = mk(t, 0, 'battlefield', SC('A', 'Creature — Bear', '', { p: 2, t: 2 })), b = mk(t, 1, 'battlefield', SC('B', 'Creature — Bear', '', { p: 2, t: 2 }));
  run(t, 'Prevent the next 1 damage that would be dealt to each creature you control this turn.');
  dmg(t, a.instanceId, 2); dmg(t, b.instanceId, 2);
  check('my creature survives 2 damage (1 prevented)', onBf(t, 0, a) && Number(a.damageMarked || 0) === 1, `${a.damageMarked}`);
  check('their creature dies', inGy(t, 1, b));
  const late = mk(t, 0, 'battlefield', SC('Late', 'Creature — Bear', '', { p: 2, t: 2 }));
  dmg(t, late.instanceId, 2);
  check('a creature that arrives later is not covered', inGy(t, 0, late));
  const l0 = life(t, 0); dmg(t, PID(t, 0), 2);
  check('I am not covered (only creatures)', life(t, 0) === l0 - 2);
}

section('Decorated Griffin: the next 1 combat damage to you');
{
  const r = comp('Prevent the next 1 combat damage that would be dealt to you this turn.', 'Decorated Griffin');
  check('reads', r.supported && r.effects[0].mode === 'you-combat', JSON.stringify(r));
  const t = base();
  const atk = mk(t, 1, 'battlefield', SC('Atk', 'Creature — Bear', '', { p: 3, t: 3 }));
  run(t, 'Prevent the next 1 combat damage that would be dealt to you this turn.');
  const l0 = life(t, 0);
  dmg(t, PID(t, 0), 4);
  check('noncombat damage is not prevented', life(t, 0) === l0 - 4, `${life(t, 0)}`);
  combat(t, [atk]);
  check('combat damage 3 - 1 prevented', life(t, 0) === l0 - 4 - 2, `${life(t, 0)}`);
  const t2 = base(); const atk2 = mk(t2, 1, 'battlefield', SC('Atk', 'Creature — Bear', '', { p: 3, t: 3 }));
  combat(t2, [atk2]);
  check('without the shield 3 damage', life(t2, 0) === 37, `${life(t2, 0)}`);
}

section('Luminesce / Radiant Kavu: damage by coloured sources');
{
  const r = comp('Prevent all damage that black sources and red sources would deal this turn.', 'Luminesce');
  check('Luminesce reads', r.supported && r.effects[0].colors?.join() === 'B,R' && !r.effects[0].combatOnly, JSON.stringify(r));
  const t = base();
  const bl = mk(t, 1, 'battlefield', SC('Black', 'Creature — Bear', '', { p: 3, t: 3, colors: ['B'] })), gr = mk(t, 1, 'battlefield', SC('Green', 'Creature — Bear', '', { p: 4, t: 4, colors: ['G'] })), rd = mk(t, 1, 'battlefield', SC('Red', 'Creature — Bear', '', { p: 5, t: 5, colors: ['R'] }));
  run(t, 'Prevent all damage that black sources and red sources would deal this turn.');
  const l0 = life(t, 0);
  dmg(t, PID(t, 0), 2, { sourceId: bl.instanceId }); dmg(t, PID(t, 0), 3, { sourceId: rd.instanceId });
  check('black and red sources deal nothing', life(t, 0) === l0, `${life(t, 0)}`);
  dmg(t, PID(t, 0), 4, { sourceId: gr.instanceId });
  check('a green source still deals damage', life(t, 0) === l0 - 4, `${life(t, 0)}`);
  const t2 = base(); const bl2 = mk(t2, 1, 'battlefield', SC('Black', 'Creature — Bear', '', { p: 3, t: 3, colors: ['B'] }));
  run(t2, 'Prevent all damage that black sources and red sources would deal this turn.');
  combat(t2, [bl2]);
  check('combat damage by a black creature is prevented too', life(t2, 0) === 40);
}
{
  const r = comp('Prevent all combat damage blue creatures and black creatures would deal this turn.', 'Radiant Kavu');
  check('Radiant Kavu reads', r.supported && r.effects[0].colors?.join() === 'U,B' && r.effects[0].combatOnly && r.effects[0].creaturesOnly, JSON.stringify(r));
  const t = base();
  const bl = mk(t, 1, 'battlefield', SC('Blue', 'Creature — Bear', '', { p: 3, t: 3, colors: ['U'] })), gr = mk(t, 1, 'battlefield', SC('Green', 'Creature — Bear', '', { p: 4, t: 4, colors: ['G'] })), bk = mk(t, 1, 'battlefield', SC('Black', 'Creature — Bear', '', { p: 5, t: 5, colors: ['B'] }));
  run(t, 'Prevent all combat damage blue creatures and black creatures would deal this turn.');
  combat(t, [bl, gr, bk]);
  check('only the green creature deals combat damage', life(t, 0) === 36, `${life(t, 0)}`);
  dmg(t, PID(t, 0), 2, { sourceId: bl.instanceId });
  check('noncombat damage by a blue creature is not prevented', life(t, 0) === 34, `${life(t, 0)}`);
}

section('Godtoucher: target creature with power 5 or greater');
{
  const r = comp('Prevent all damage that would be dealt to target creature with power 5 or greater this turn.', 'Godtoucher');
  check('reads with the power limit in the target', r.supported && r.effects[0].kind === 'prevent-damage' && /power 5 or greater/.test(r.requirements[0]?.scope || ''), JSON.stringify(r));
  const t = base();
  const big = mk(t, 0, 'battlefield', SC('Big', 'Creature — Giant', '', { p: 5, t: 5 }));
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, [r.requirements[0].bind]: big.instanceId });
  dmg(t, big.instanceId, 9);
  check('all damage to it is prevented', onBf(t, 0, big) && !Number(big.damageMarked || 0));
}

section('Leap of Faith: flying and no damage to that creature');
{
  const text = 'Target creature gains flying until end of turn. Prevent all damage that would be dealt to that creature this turn.';
  const r = comp(text, 'Leap of Faith');
  check('reads with one target', r.supported && r.requirements.length === 1 && r.effects.length === 2 && r.effects[1].bind === r.requirements[0].bind, JSON.stringify(r));
  const t = base();
  const a = mk(t, 0, 'battlefield', SC('A', 'Creature — Bear', '', { p: 2, t: 2 })), b = mk(t, 0, 'battlefield', SC('B', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, [r.requirements[0].bind]: a.instanceId });
  dmg(t, a.instanceId, 7); dmg(t, b.instanceId, 7);
  check('the target takes no damage, another creature does', onBf(t, 0, a) && inGy(t, 0, b));
}

section('Ethereal Ambush: manifest the top two cards');
{
  const r = comp('Manifest the top two cards of your library.', 'Ethereal Ambush');
  check('reads as two manifests', r.supported && r.effects.length === 2 && r.effects.every(e => e.kind === 'manifest'), JSON.stringify(r));
  const t = base();
  const lib0 = t.P(0).deck.remainingLibrary.length, bf0 = t.P(0).deck.battlefield.length;
  const topIds = t.P(0).deck.remainingLibrary.slice(0, 2).map(c => c.instanceId);
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null });
  const bf = t.P(0).deck.battlefield;
  check('two cards left the library face down', t.P(0).deck.remainingLibrary.length === lib0 - 2 && bf.length === bf0 + 2, `${t.P(0).deck.remainingLibrary.length} ${bf.length}`);
  check('they are the top two cards', topIds.every(id => bf.some(c => c.instanceId === id && c.faceDown !== false)));
}

section('Disarm / Strip Bare / Treefolk Mystic');
{
  const t = base();
  const host = mk(t, 1, 'battlefield', SC('Host', 'Creature — Bear', '', { p: 2, t: 2 }));
  const sword = mk(t, 0, 'battlefield', SC('Sword', 'Artifact — Equipment', '')), boots = mk(t, 0, 'battlefield', SC('Boots', 'Artifact — Equipment', '')), aura = mk(t, 0, 'battlefield', SC('Pacifism', 'Enchantment — Aura', 'Enchant creature'));
  const other = mk(t, 1, 'battlefield', SC('Other', 'Creature — Bear', '', { p: 2, t: 2 })), osword = mk(t, 0, 'battlefield', SC('OSword', 'Artifact — Equipment', ''));
  const attach = (e, h) => { e.attachedTo = h.instanceId; h.attachments = [...(h.attachments || []), e.instanceId]; };
  attach(sword, host); attach(boots, host); attach(aura, host); attach(osword, other);
  const r = comp('Unattach all Equipment from target creature.', 'Disarm');
  check('Disarm reads', r.supported && r.requirements.length === 1, JSON.stringify(r));
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, [r.requirements[0].bind]: host.instanceId });
  check('both Equipment are unattached and stay on the battlefield', !sword.attachedTo && !boots.attachedTo && onBf(t, 0, sword) && onBf(t, 0, boots));
  check('the Aura stays attached', aura.attachedTo === host.instanceId && onBf(t, 0, aura));
  check('the other creature keeps its Equipment', osword.attachedTo === other.instanceId);
  check('the host no longer lists the Equipment', !(host.attachments || []).includes(sword.instanceId) && (host.attachments || []).includes(aura.instanceId));
  // Strip Bare
  const t2 = base();
  const h2 = mk(t2, 1, 'battlefield', SC('Host', 'Creature — Bear', '', { p: 2, t: 2 })), o2 = mk(t2, 1, 'battlefield', SC('Other', 'Creature — Bear', '', { p: 2, t: 2 }));
  const s2 = mk(t2, 0, 'battlefield', SC('Sword', 'Artifact — Equipment', '')), a2 = mk(t2, 0, 'battlefield', SC('Pacifism', 'Enchantment — Aura', 'Enchant creature')), oa2 = mk(t2, 0, 'battlefield', SC('Other Aura', 'Enchantment — Aura', 'Enchant creature'));
  attach(s2, h2); attach(a2, h2); attach(oa2, o2);
  const r2 = comp('Destroy all Auras and Equipment attached to target creature.', 'Strip Bare');
  check('Strip Bare reads', r2.supported && r2.requirements.length === 1, JSON.stringify(r2));
  applyEffects(t2.game, PID(t2, 0), r2.effects, { sourceId: null, [r2.requirements[0].bind]: h2.instanceId });
  check('the Aura and the Equipment are destroyed', inGy(t2, 0, s2) && inGy(t2, 0, a2));
  check('the creature and the other Aura are untouched', onBf(t2, 1, h2) && onBf(t2, 0, oa2));
}
{ // Treefolk Mystic: blocks or becomes blocked by a creature: destroy all Auras attached to that creature
  const text = 'Whenever this creature blocks or becomes blocked by a creature, destroy all Auras attached to that creature.';
  const full = analyzeDefinitionSupport(scryfallToDefinition(SC('Treefolk Mystic', 'Creature — Treefolk', text, { p: 2, t: 2 })));
  check('Treefolk Mystic is automatic', full.triggers.length === 1 && full.triggers.every(x => x.supported), JSON.stringify(full.unsupported));
  for (const mysticBlocks of [false, true]) {
    const t = base();
    const mystic = mk(t, mysticBlocks ? 1 : 0, 'battlefield', SC('Treefolk Mystic', 'Creature — Treefolk', text, { p: 2, t: 2 }));
    const foe = mk(t, mysticBlocks ? 0 : 1, 'battlefield', SC('Foe', 'Creature — Bear', '', { p: 2, t: 4 }));
    const aura = mk(t, 0, 'battlefield', SC('Pacifism', 'Enchantment — Aura', 'Enchant creature')), myAura = mk(t, 0, 'battlefield', SC('Boon', 'Enchantment — Aura', 'Enchant creature'));
    foe.attachedTo = undefined;
    aura.attachedTo = foe.instanceId; foe.attachments = [aura.instanceId];
    myAura.attachedTo = mystic.instanceId; mystic.attachments = [myAura.instanceId];
    const attacker = mysticBlocks ? foe : mystic, blocker = mysticBlocks ? mystic : foe;
    queueTriggers(t.game, { type: 'blocks', blockerId: blocker.instanceId, attackerId: attacker.instanceId, sourceId: blocker.instanceId, controllerId: blocker.controllerId || PID(t, mysticBlocks ? 1 : 0) });
    const mine = (t.game.pendingTriggers || []).filter(x => x.sourceId === mystic.instanceId);
    check(`${mysticBlocks ? 'blocks' : 'becomes blocked'}: the trigger fires once`, mine.length === 1, String(mine.length));
    if (mine.length !== 1) continue;
    const b = triggerBindings(t.game, mine[0]);
    const r = comp('destroy all Auras attached to that creature.', 'Treefolk Mystic');
    applyEffects(t.game, PID(t, mysticBlocks ? 1 : 0), r.effects, { ...b });
    check('the Aura on the other creature is destroyed', inGy(t, 0, aura));
    check('the Mystic\'s own Aura is kept', onBf(t, 0, myAura));
  }
}

section('Counterintelligence: one or two target creatures');
{
  const r = comp("Return one or two target creatures to their owners' hands.", 'Counterintelligence');
  const q = r.requirements[0];
  check('reads as one or two', r.supported && q.kind === 'multi-target' && q.min === 1 && q.max === 2, JSON.stringify(r));
  const t = base();
  const a = mk(t, 0, 'battlefield', SC('A', 'Creature — Bear', '', { p: 2, t: 2 })), b = mk(t, 1, 'battlefield', SC('B', 'Creature — Bear', '', { p: 2, t: 2 })), c = mk(t, 1, 'battlefield', SC('C', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, [q.bind]: [a.instanceId, b.instanceId] });
  check('both chosen creatures go to their owners\' hands', t.P(0).deck.hand.some(x => x.instanceId === a.instanceId) && t.P(1).deck.hand.some(x => x.instanceId === b.instanceId));
  check('a third creature stays', onBf(t, 1, c));
}

section('Grip of Desolation: exile target creature and target land');
{
  const r = comp('Exile target creature and target land.', 'Grip of Desolation');
  check('reads as two targets, two exiles', r.supported && r.effects.length === 2 && r.requirements.length === 2 && r.requirements[0].scope === 'target creature' && r.requirements[1].scope === 'target land', JSON.stringify(r));
  const t = base();
  const c = mk(t, 1, 'battlefield', SC('C', 'Creature — Bear', '', { p: 2, t: 2 })), l = mk(t, 1, 'battlefield', SC('L', 'Land — Forest', ''));
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, [r.requirements[0].bind]: c.instanceId, [r.requirements[1].bind]: l.instanceId });
  check('both are exiled', t.P(1).deck.exile?.some(x => x.instanceId === c.instanceId) && t.P(1).deck.exile?.some(x => x.instanceId === l.instanceId));
  check('"destroy" with two kinds reads as two targets too', comp('Destroy target artifact and target enchantment.').requirements.length === 2);
  check('two targets of the same kind stay as before (not read by this)', comp('Destroy target creature and target creature.').requirements.length === 1 || !comp('Destroy target creature and target creature.').supported);
}

section('Leeches: lose all poison counters, then that much damage');
{
  const text = 'Target player loses all poison counters. Leeches deals that much damage to that player.';
  const r = comp(text, 'Leeches');
  check('reads', r.supported && r.requirements.length === 1 && r.effects.length === 2, JSON.stringify(r));
  const t = base();
  t.P(1).poison = 4;
  const l1 = life(t, 1);
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, [r.requirements[0].bind]: PID(t, 1) });
  check('the poison counters are gone', Number(t.P(1).poison || 0) === 0);
  check('4 damage to that player', life(t, 1) === l1 - 4, `${life(t, 1)}`);
  const t2 = base(); const l2 = life(t2, 1);
  applyEffects(t2.game, PID(t2, 0), r.effects, { sourceId: null, [r.requirements[0].bind]: PID(t2, 1) });
  check('no poison counters: no damage', life(t2, 1) === l2);
}

section('Rag Man: reveals their hand and discards a creature card at random');
{
  const text = '{B}{B}{B}, {T}: Target opponent reveals their hand and discards a creature card at random. Activate only during your turn.';
  const full = analyzeDefinitionSupport(scryfallToDefinition(SC('Rag Man', 'Creature — Human Minion', text, { p: 2, t: 1 })));
  check('Rag Man is automatic', full.activated.length === 1 && full.activated.every(x => x.supported !== false), JSON.stringify(full.unsupported));
  const r = comp('Target opponent reveals their hand and discards a creature card at random.', 'Rag Man');
  check('reads with an opponent target', r.supported && r.requirements[0].kind === 'player' && r.requirements[0].scope === 'opponent', JSON.stringify(r));
  const t = base();
  const hand = t.P(1).deck.hand; hand.length = 0;
  const cr = mk(t, 1, 'hand', SC('Creature', 'Creature — Bear', '', { p: 1, t: 1 })), sp = mk(t, 1, 'hand', SC('Spell', 'Sorcery', ''));
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, [r.requirements[0].bind]: PID(t, 1) });
  check('the creature card is discarded, the sorcery stays', inGy(t, 1, cr) && t.P(1).deck.hand.some(x => x.instanceId === sp.instanceId));
  const before = t.P(1).deck.hand.length;
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, [r.requirements[0].bind]: PID(t, 1) });
  check('no creature card in hand: nothing is discarded', t.P(1).deck.hand.length === before);
  check('it was that opponent who discarded (not me)', t.P(0).deck.graveyard.length === 0);
}

done();
