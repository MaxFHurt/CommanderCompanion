// Phase 14 batch 10, agent C: triggers the game never fired (effects-b120C.js): damage wordings, "dealt damage by … this turn dies",
// tapped for mana, turned face up, and subject words (historic, outlaw, shadow, N/N, base power).   node tests/node/b133.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(33);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { queueTriggers, resolveTrigger } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `c${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, layout: 'normal', legalities: { commander: 'legal' } });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b133-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c0 = t.give(i, 'Forest', zone), c = (t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c0.instanceId) || c0;
  c0.definitionId = id; c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return c;
}
function base() {
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false; t.game.turnNumber = 5;
  return t;
}
const bear = (t, i, name = 'Bear', type = 'Creature — Bear', p = 2, th = 2, text = '') => mk(t, i, 'battlefield', SC(name, type, text, { p, t: th }));
const me = t => t.P(0).playerId, opp = t => t.P(1).playerId;
/** Send an event to the game; return the triggers that went to the stack for `card`. */
const fire = (t, card, ev) => { t.game.pendingTriggers = []; queueTriggers(t.game, ev); return (t.game.pendingTriggers || []).filter(x => x.sourceId === card.instanceId); };
const resolveAll = (t, list) => { for (const tr of list) resolveTrigger(t.game, tr, triggerBindings(t.game, tr)); };
const ctr = (c, k = '+1/+1') => Number(c.counters?.[k] || 0);
const gyHas = (t, i, c) => t.P(i).deck.graveyard.some(x => x.instanceId === c.instanceId);
const inBf = (t, i, c) => t.P(i).deck.battlefield.some(x => x.instanceId === c.instanceId);

section('"you\'re dealt combat damage" (Swarmborn Giant)');
{
  const t = base();
  const g = mk(t, 0, 'battlefield', SC('Swarmborn Giant', 'Creature — Giant', "When you're dealt combat damage, sacrifice this creature.", { p: 6, t: 6 }));
  const atk = bear(t, 1);
  check('damage to me: triggers', fire(t, g, { type: 'combat-damage-player', sourceId: atk.instanceId, controllerId: opp(t), playerId: me(t), amount: 2 }).length === 1);
  check('damage to the opponent: no trigger', fire(t, g, { type: 'combat-damage-player', sourceId: atk.instanceId, controllerId: me(t), playerId: opp(t), amount: 2 }).length === 0);
  const tr = fire(t, g, { type: 'combat-damage-player', sourceId: atk.instanceId, controllerId: opp(t), playerId: me(t), amount: 2 });
  resolveAll(t, tr);
  check('it sacrifices itself', gyHas(t, 0, g) && !inBf(t, 0, g));
  { // two creatures dealing combat damage at once queue two triggers; the second finds nothing left to sacrifice and must not fail
    const t2 = base(); const g2 = mk(t2, 0, 'battlefield', SC('Swarmborn Giant', 'Creature — Giant', "When you're dealt combat damage, sacrifice this creature.", { p: 6, t: 6 }));
    const a1 = bear(t2, 1), a2 = bear(t2, 1);
    t2.game.pendingTriggers = [];
    queueTriggers(t2.game, { type: 'combat-damage-player', sourceId: a1.instanceId, controllerId: opp(t2), playerId: me(t2), amount: 2 });
    queueTriggers(t2.game, { type: 'combat-damage-player', sourceId: a2.instanceId, controllerId: opp(t2), playerId: me(t2), amount: 2 });
    let ok = true; try { resolveAll(t2, t2.game.pendingTriggers.filter(x => x.sourceId === g2.instanceId)); } catch (e) { ok = false; }
    check('Swarmborn Giant: two simultaneous hits do not break the second trigger', ok && gyHas(t2, 0, g2));
  }
}

section('"this creature deals damage to a <Type>": destroy that creature');
for (const [name, text, goodType, badType] of [
  ['Vampire Slayer', 'Whenever this creature deals damage to a Vampire, destroy that creature.', 'Creature — Vampire', 'Creature — Human'],
  ['East-Mark Cavalier', 'Whenever this creature deals damage to a Goblin or Orc, destroy that creature.', 'Creature — Orc', 'Creature — Elf'],
]) {
  const t = base();
  const s = mk(t, 0, 'battlefield', SC(name, 'Creature — Human Soldier', text, { p: 2, t: 2 }));
  const good = bear(t, 1, 'Good', goodType, 3, 3), bad = bear(t, 1, 'Bad', badType, 3, 3);
  check(`${name}: no trigger for a ${badType}`, fire(t, s, { type: 'combat-damage-creature', sourceId: s.instanceId, controllerId: me(t), targetId: bad.instanceId, amount: 2 }).length === 0);
  check(`${name}: no trigger when another creature deals the damage`, fire(t, s, { type: 'damage-permanent', sourceId: bad.instanceId, controllerId: opp(t), targetId: good.instanceId, amount: 2 }).length === 0);
  const tr = fire(t, s, { type: 'combat-damage-creature', sourceId: s.instanceId, controllerId: me(t), targetId: good.instanceId, amount: 2 });
  check(`${name}: triggers for a ${goodType}`, tr.length === 1);
  resolveAll(t, tr);
  check(`${name}: destroys the creature it damaged, not the other`, gyHas(t, 1, good) && inBf(t, 1, bad));
  const tr2 = fire(t, s, { type: 'damage-permanent', sourceId: s.instanceId, controllerId: me(t), targetId: bad.instanceId, amount: 1 });
  check(`${name}: noncombat damage to the wrong type: no trigger`, tr2.length === 0);
}

section('"is dealt noncombat damage" (Smaug)');
{
  const t = base();
  const s = mk(t, 0, 'battlefield', SC('Smaug the Impenetrable', 'Legendary Creature — Dragon', 'Whenever Smaug is dealt noncombat damage, create that many Treasure tokens.', { p: 6, t: 5 }));
  check('combat damage: no trigger', fire(t, s, { type: 'combat-damage-creature', sourceId: bear(t, 1).instanceId, controllerId: opp(t), targetId: s.instanceId, amount: 3 }).length === 0);
  check('damage to another creature: no trigger', fire(t, s, { type: 'damage-permanent', sourceId: null, controllerId: opp(t), targetId: bear(t, 0).instanceId, amount: 3 }).length === 0);
  const tr = fire(t, s, { type: 'damage-permanent', sourceId: null, controllerId: opp(t), targetId: s.instanceId, amount: 3 });
  check('noncombat damage: triggers', tr.length === 1);
  const before = t.P(0).deck.battlefield.filter(c => /Treasure/.test(t.game.cardDefinitions[c.definitionId]?.name || c.name || '')).length;
  resolveAll(t, tr);
  const after = t.P(0).deck.battlefield.filter(c => /Treasure/.test(t.game.cardDefinitions[c.definitionId]?.name || c.name || '')).length;
  check('three Treasures for 3 damage', after - before === 3, `${before} -> ${after}`);
}

section('"a source you control deals noncombat damage to one or more of your opponents during your turn" (Molten Lavamancer)');
{
  const t = base(); t.game.activePlayerId = me(t);
  const l = mk(t, 0, 'battlefield', SC('Molten Lavamancer', 'Creature — Elemental Warlock Villain', 'Prowess\nWhenever a source you control deals noncombat damage to one or more of your opponents during your turn, you create a 1/1 red Elemental creature token. This ability triggers only once each turn.', { p: 2, t: 2 }));
  const ev = (src, who, ctl, combat) => ({ type: 'damage-player', sourceId: src, controllerId: ctl, playerId: who, amount: 2, combat });
  check('damage to myself: no trigger', fire(t, l, ev(null, me(t), me(t), false)).length === 0);
  check("an opponent's source damaging me: no trigger", fire(t, l, ev(null, me(t), opp(t), false)).length === 0);
  t.game.activePlayerId = opp(t);
  check("on the opponent's turn: no trigger", fire(t, l, ev(null, opp(t), me(t), false)).length === 0);
  t.game.activePlayerId = me(t);
  const tr = fire(t, l, ev(null, opp(t), me(t), false));
  check('my source, noncombat, an opponent, my turn: triggers', tr.length === 1);
  const n0 = t.P(0).deck.battlefield.length; resolveAll(t, tr);
  check('creates a 1/1 token', t.P(0).deck.battlefield.length === n0 + 1);
  check('once each turn: the second hit does not trigger', fire(t, l, ev(null, opp(t), me(t), false)).length === 0);
}

section('"a creature dealt damage by <it / equipped creature> this turn dies"');
{
  const t = base();
  const sc = mk(t, 0, 'battlefield', SC('Scythe of the Wretched', 'Artifact — Equipment', 'Equipped creature gets +2/+2.\nWhenever a creature dealt damage by equipped creature this turn dies, return that card to the battlefield under your control. Attach this Equipment to that creature.\nEquip {4}', {}));
  const holder = bear(t, 0, 'Holder', 'Creature — Human', 2, 2), other = bear(t, 0, 'Other', 'Creature — Human', 2, 2), victim = bear(t, 1, 'Victim', 'Creature — Bear', 2, 2), bystander = bear(t, 1, 'Bystander', 'Creature — Bear', 2, 2);
  sc.attachedTo = holder.instanceId;
  queueTriggers(t.game, { type: 'combat-damage-creature', sourceId: holder.instanceId, controllerId: me(t), targetId: victim.instanceId, amount: 2 });
  queueTriggers(t.game, { type: 'combat-damage-creature', sourceId: other.instanceId, controllerId: me(t), targetId: bystander.instanceId, amount: 2 });
  check('a creature the equipped creature did not damage: no trigger', fire(t, sc, { type: 'dies', sourceId: bystander.instanceId, controllerId: opp(t), ownerId: opp(t), definitionId: bystander.definitionId, typeLine: 'Creature — Bear' }).length === 0);
  const tr = fire(t, sc, { type: 'dies', sourceId: victim.instanceId, controllerId: opp(t), ownerId: opp(t), definitionId: victim.definitionId, typeLine: 'Creature — Bear' });
  check('the victim of the equipped creature dies: triggers', tr.length === 1);
  { // resolution: the dead creature comes back under my control and the Equipment attaches to it
    const t2 = base();
    const sc2 = mk(t2, 0, 'battlefield', SC('Scythe of the Wretched', 'Artifact — Equipment', 'Equipped creature gets +2/+2.\nWhenever a creature dealt damage by equipped creature this turn dies, return that card to the battlefield under your control. Attach this Equipment to that creature.\nEquip {4}', {}));
    const h2 = bear(t2, 0, 'Holder', 'Creature — Human', 2, 2), v2 = bear(t2, 1, 'Victim', 'Creature — Bear', 2, 2);
    sc2.attachedTo = h2.instanceId;
    queueTriggers(t2.game, { type: 'combat-damage-creature', sourceId: h2.instanceId, controllerId: me(t2), targetId: v2.instanceId, amount: 2 });
    const idx = t2.P(1).deck.battlefield.indexOf(v2); t2.P(1).deck.battlefield.splice(idx, 1); t2.P(1).deck.graveyard.push(v2); v2.zone = 'graveyard';
    const tr2 = fire(t2, sc2, { type: 'dies', sourceId: v2.instanceId, controllerId: opp(t2), ownerId: opp(t2), definitionId: v2.definitionId, typeLine: 'Creature — Bear' });
    resolveAll(t2, tr2);
    check('Scythe: the victim returns under my control', t2.P(0).deck.battlefield.some(c => c.instanceId === v2.instanceId) && !gyHas(t2, 1, v2));
    check('Scythe: the Equipment is attached to it', sc2.attachedTo === v2.instanceId, String(sc2.attachedTo));
  }
  t.game.turnNumber = 6;
  check('next turn it no longer counts', fire(t, sc, { type: 'dies', sourceId: victim.instanceId, controllerId: opp(t), ownerId: opp(t), definitionId: victim.definitionId, typeLine: 'Creature — Bear' }).length === 0);
  t.game.turnNumber = 5;
  sc.attachedTo = other.instanceId;
  check('equipped to another creature: no trigger', fire(t, sc, { type: 'dies', sourceId: victim.instanceId, controllerId: opp(t), ownerId: opp(t), definitionId: victim.definitionId, typeLine: 'Creature — Bear' }).length === 0);
}

section('taps for mana (Scald, Burning Earth, Storm Cauldron)');
{
  const t = base();
  const scald = mk(t, 0, 'battlefield', SC('Scald', 'Enchantment', 'Whenever a player taps an Island for mana, this enchantment deals 1 damage to that player.'));
  const burn = mk(t, 0, 'battlefield', SC('Burning Earth', 'Enchantment', 'Whenever a player taps a nonbasic land for mana, this enchantment deals 1 damage to that player.'));
  const isl = mk(t, 1, 'battlefield', SC('Island', 'Basic Land — Island')), nb = mk(t, 1, 'battlefield', SC('Strand', 'Land')), mtn = mk(t, 1, 'battlefield', SC('Mountain', 'Basic Land — Mountain'));
  const tap = (c, who) => ({ type: 'tapped-for-mana', sourceId: c.instanceId, definitionId: c.definitionId, controllerId: who, playerId: who, color: 'U', land: true, typeLine: t.game.cardDefinitions[c.definitionId].typeLine });
  check('Scald: an Island triggers', fire(t, scald, tap(isl, opp(t))).length === 1);
  check('Scald: a Mountain does not', fire(t, scald, tap(mtn, opp(t))).length === 0);
  check('Scald: a nonbasic land does not', fire(t, scald, tap(nb, opp(t))).length === 0);
  const life = t.P(1).life; resolveAll(t, fire(t, scald, tap(isl, opp(t))));
  check('Scald: damages the player who tapped it', t.P(1).life === life - 1 && t.P(0).life === 40, `${life} -> ${t.P(1).life}`);
  check('Burning Earth: a nonbasic land triggers', fire(t, burn, tap(nb, opp(t))).length === 1);
  check('Burning Earth: a basic land does not', fire(t, burn, tap(isl, opp(t))).length === 0);
  const cauldron = mk(t, 0, 'battlefield', SC('Storm Cauldron', 'Artifact', 'Each player may play an additional land during each of their turns.\nWhenever a land is tapped for mana, return it to its owner\'s hand.'));
  const tr = fire(t, cauldron, tap(isl, opp(t)));
  check('Storm Cauldron: any land triggers', tr.length === 1);
  resolveAll(t, tr);
  check('Storm Cauldron: that land returns to its owner\'s hand', t.P(1).deck.hand.some(c => c.instanceId === isl.instanceId) && !inBf(t, 1, isl));
  check('Storm Cauldron: a creature tapped for mana does not trigger', fire(t, cauldron, { ...tap(bear(t, 1), opp(t)), land: false, typeLine: 'Creature — Bear' }).length === 0);
}

section('"Whenever you turn a permanent face up" (Growing Dread)');
{
  const t = base();
  const g = mk(t, 0, 'battlefield', SC('Growing Dread', 'Enchantment', 'Flash\nWhen this enchantment enters, manifest dread.\nWhenever you turn a permanent face up, put a +1/+1 counter on it.'));
  const fd = bear(t, 0, 'Face-down', 'Creature — Bear'), theirs = bear(t, 1);
  check("an opponent's permanent turning up: no trigger", fire(t, g, { type: 'turned-face-up', sourceId: theirs.instanceId, controllerId: opp(t) }).length === 0);
  const tr = fire(t, g, { type: 'turned-face-up', sourceId: fd.instanceId, controllerId: me(t) });
  check('my permanent turning up: triggers', tr.length === 1);
  resolveAll(t, tr);
  check('the permanent that turned up gets the counter', ctr(fd) === 1 && ctr(g) === 0);
}

section('subject words: shadow, historic, outlaw, 1/1, power = toughness, base power');
{
  const t = base();
  const gh = mk(t, 0, 'battlefield', SC('Dauthi Ghoul', 'Creature — Dauthi Zombie', 'Shadow (This creature can block or be blocked by only creatures with shadow.)\nWhenever a creature with shadow dies, put a +1/+1 counter on this creature.', { p: 1, t: 1 }));
  const sh = bear(t, 1, 'Shade', 'Creature — Shade', 1, 1, 'Shadow'), plain = bear(t, 1, 'Plain');
  const die = c => ({ type: 'dies', sourceId: c.instanceId, controllerId: opp(t), ownerId: opp(t), definitionId: c.definitionId, typeLine: t.game.cardDefinitions[c.definitionId].typeLine });
  check('Dauthi Ghoul: a creature with shadow dying triggers', fire(t, gh, die(sh)).length === 1);
  check('Dauthi Ghoul: a plain creature does not', fire(t, gh, die(plain)).length === 0);
}
{
  const t = base();
  const aya = mk(t, 0, 'battlefield', SC('Aya of Alexandria', 'Legendary Creature — Human Assassin', 'Menace, lifelink\nWhenever a historic creature you control deals combat damage to a player, create a 1/1 black Assassin creature token with menace.', { p: 2, t: 2 }));
  const art = bear(t, 0, 'Golem', 'Artifact Creature — Golem', 3, 3), leg = bear(t, 0, 'Legend', 'Legendary Creature — Elf', 3, 3), plain = bear(t, 0, 'Plain');
  const hit = (c, ctl = me(t)) => ({ type: 'combat-damage-player', sourceId: c.instanceId, controllerId: ctl, playerId: opp(t), amount: 3, definitionId: c.definitionId });
  check('Aya: an artifact creature triggers', fire(t, aya, hit(art)).length === 1);
  check('Aya: a legendary creature triggers', fire(t, aya, hit(leg)).length === 1);
  check('Aya: a plain creature does not', fire(t, aya, hit(plain)).length === 0);
  check("Aya: an opponent's artifact creature does not", fire(t, aya, hit(bear(t, 1, 'TheirGolem', 'Artifact Creature — Golem'), opp(t))).length === 0);
}
{
  const t = base();
  const vs = mk(t, 0, 'battlefield', SC('Vial Smasher, Gleeful Grenadier', 'Legendary Creature — Goblin Mercenary', 'Whenever another outlaw you control enters, Vial Smasher deals 1 damage to target opponent.', { p: 2, t: 2 }));
  const enter = c => ({ type: 'enters-battlefield', sourceId: c.instanceId, controllerId: c.controllerId || me(t), definitionId: c.definitionId, typeLine: t.game.cardDefinitions[c.definitionId].typeLine });
  check('Vial Smasher: a Rogue entering triggers', fire(t, vs, enter(bear(t, 0, 'Rogue', 'Creature — Human Rogue'))).length === 1);
  check('Vial Smasher: a Bear does not', fire(t, vs, enter(bear(t, 0))).length === 0);
  check('Vial Smasher: itself entering does not', fire(t, vs, enter(vs)).length === 0);
  const rc = mk(t, 0, 'battlefield', SC('Rakish Crew', 'Enchantment', 'Whenever an outlaw you control dies, each opponent loses 1 life and you gain 1 life.'));
  const die = c => ({ type: 'dies', sourceId: c.instanceId, controllerId: me(t), ownerId: me(t), definitionId: c.definitionId, typeLine: t.game.cardDefinitions[c.definitionId].typeLine });
  check('Rakish Crew: an outlaw dying triggers', fire(t, rc, die(bear(t, 0, 'Pirate', 'Creature — Human Pirate'))).length === 1);
  check('Rakish Crew: a Bear dying does not', fire(t, rc, die(bear(t, 0))).length === 0);
}
{
  const t = base();
  const sm = mk(t, 0, 'graveyard', SC('Sword of the Meek', 'Artifact — Equipment', 'Equipped creature gets +1/+2.\nEquip {2}\nWhenever a 1/1 creature you control enters, you may return this card from your graveyard to the battlefield, then attach it to that creature.'));
  const enter = c => ({ type: 'enters-battlefield', sourceId: c.instanceId, controllerId: c.controllerId || me(t), definitionId: c.definitionId, typeLine: t.game.cardDefinitions[c.definitionId].typeLine });
  check('Sword of the Meek: a 1/1 creature of mine entering triggers from the graveyard', fire(t, sm, enter(bear(t, 0, 'Tiny', 'Creature — Bear', 1, 1))).length === 1);
  check('Sword of the Meek: a 2/2 does not', fire(t, sm, enter(bear(t, 0))).length === 0);
  check("Sword of the Meek: an opponent's 1/1 does not", fire(t, sm, enter({ ...bear(t, 1, 'TheirTiny', 'Creature — Bear', 1, 1), controllerId: opp(t) })).length === 0);
  { const tiny = bear(t, 0, 'Tiny2', 'Creature — Bear', 1, 1);
    const tr = fire(t, sm, enter(tiny));
    for (const x of tr) resolveTrigger(t.game, x, { ...triggerBindings(t.game, x), mayDo0: false });
    check('Sword of the Meek: declining leaves it in the graveyard (no error)', gyHas(t, 0, sm) && !inBf(t, 0, sm));
    const tr2 = fire(t, sm, enter(tiny));
    for (const x of tr2) resolveTrigger(t.game, x, { ...triggerBindings(t.game, x), mayDo0: true });
    check('Sword of the Meek: accepting returns it and attaches it to the 1/1', inBf(t, 0, sm) && sm.attachedTo === tiny.instanceId, String(sm.attachedTo)); }
  const sy = mk(t, 0, 'battlefield', SC('Symmetry Matrix', 'Artifact', 'Whenever a creature you control with power equal to its toughness enters, you may pay {1}. If you do, draw a card.'));
  check('Symmetry Matrix: a 2/2 triggers', fire(t, sy, enter(bear(t, 0))).length === 1);
  check('Symmetry Matrix: a 3/2 does not', fire(t, sy, enter(bear(t, 0, 'Odd', 'Creature — Bear', 3, 2))).length === 0);
  const ra = mk(t, 0, 'battlefield', SC('Rapid Augmenter', 'Creature — Otter Artificer', 'Haste\nWhenever another creature you control with base power 1 enters, it gains haste until end of turn.', { p: 1, t: 1 }));
  check('Rapid Augmenter: a base power 1 creature triggers', fire(t, ra, enter(bear(t, 0, 'One', 'Creature — Bear', 1, 4))).length === 1);
  check('Rapid Augmenter: base power 2 does not', fire(t, ra, enter(bear(t, 0))).length === 0);
  const dc = mk(t, 0, 'battlefield', SC('Decorated Champion', 'Creature — Elf Warrior', 'Whenever another Warrior your team controls enters, put a +1/+1 counter on this creature.', { p: 2, t: 2 }));
  check('Decorated Champion: my Warrior triggers', fire(t, dc, enter(bear(t, 0, 'Warrior', 'Creature — Human Warrior'))).length === 1);
  check("Decorated Champion: an opponent's Warrior does not", fire(t, dc, enter({ ...bear(t, 1, 'Foe', 'Creature — Human Warrior'), controllerId: opp(t) })).length === 0);
}

section('planeswalker damage, second draw, Brownscale, clash, natural 20, exploit');
{
  const t = base();
  const z = mk(t, 0, 'battlefield', SC('Zagras, Thief of Heartbeats', 'Legendary Creature — Vampire Rogue', 'Flying, deathtouch, haste\nWhenever a creature you control deals combat damage to a planeswalker, destroy that planeswalker.', { p: 2, t: 2 }));
  const mine = bear(t, 0), theirs = bear(t, 1), pw = mk(t, 1, 'battlefield', SC('Jace', 'Legendary Planeswalker — Jace', '', {})), pw2 = mk(t, 0, 'battlefield', SC('Own PW', 'Planeswalker — Test', '', {}));
  check('Zagras: my creature hits a planeswalker: triggers', fire(t, z, { type: 'combat-damage-creature', sourceId: mine.instanceId, controllerId: me(t), targetId: pw.instanceId, amount: 2 }).length === 1);
  check("Zagras: an opponent's creature does not", fire(t, z, { type: 'combat-damage-creature', sourceId: theirs.instanceId, controllerId: opp(t), targetId: pw2.instanceId, amount: 2 }).length === 0);
  check('Zagras: damage to a creature does not', fire(t, z, { type: 'combat-damage-creature', sourceId: mine.instanceId, controllerId: me(t), targetId: theirs.instanceId, amount: 2 }).length === 0);
  check('Zagras: noncombat damage does not', fire(t, z, { type: 'damage-permanent', sourceId: mine.instanceId, controllerId: me(t), targetId: pw.instanceId, amount: 2 }).length === 0);
  const tr = fire(t, z, { type: 'combat-damage-creature', sourceId: mine.instanceId, controllerId: me(t), targetId: pw.instanceId, amount: 2 });
  resolveAll(t, tr);
  check('Zagras: destroys the damaged planeswalker only', gyHas(t, 1, pw) && inBf(t, 0, pw2));
  const hb = mk(t, 0, 'battlefield', SC('Hooded Blightfang', 'Creature — Snake', 'Deathtouch\nWhenever a creature you control with deathtouch deals damage to a planeswalker, destroy that planeswalker.', { p: 1, t: 1 }));
  const dt = bear(t, 0, 'Toucher', 'Creature — Snake', 1, 1, 'Deathtouch'), pw3 = mk(t, 1, 'battlefield', SC('Jace2', 'Legendary Planeswalker — Jace', '', {}));
  check('Blightfang: a deathtouch creature (noncombat damage too) triggers', fire(t, hb, { type: 'damage-permanent', sourceId: dt.instanceId, controllerId: me(t), targetId: pw3.instanceId, amount: 1 }).length === 1);
  check('Blightfang: a creature without deathtouch does not', fire(t, hb, { type: 'damage-permanent', sourceId: mine.instanceId, controllerId: me(t), targetId: pw3.instanceId, amount: 1 }).length === 0);
}
{
  const t = base();
  const c4 = mk(t, 0, 'battlefield', SC('The Council of Four', 'Legendary Creature — Human Advisor', 'Whenever a player draws their second card during their turn, you draw a card.', { p: 2, t: 2 }));
  t.game.activePlayerId = opp(t);
  check("the opponent's second draw on their turn triggers", fire(t, c4, { type: 'draw', playerId: opp(t), drawNumberThisTurn: 2 }).length === 1);
  check('the first draw does not', fire(t, c4, { type: 'draw', playerId: opp(t), drawNumberThisTurn: 1 }).length === 0);
  check("a second draw on someone else's turn does not", fire(t, c4, { type: 'draw', playerId: me(t), drawNumberThisTurn: 2 }).length === 0);
  const h0 = t.P(0).deck.hand.length; resolveAll(t, fire(t, c4, { type: 'draw', playerId: opp(t), drawNumberThisTurn: 2 }));
  check('its controller draws', t.P(0).deck.hand.length === h0 + 1);
}
{
  const t = base();
  const gb = mk(t, 0, 'hand', SC('Golgari Brownscale', 'Creature — Lizard', 'When this card is put into your hand from your graveyard, you gain 2 life.\nDredge 2', { p: 2, t: 3 }));
  const ev = (from, to, id = gb.instanceId) => ({ type: 'zone-change', sourceId: id, definitionId: gb.definitionId, from, to, controllerId: me(t), ownerId: me(t) });
  check('Brownscale: graveyard to hand triggers (from the hand)', fire(t, gb, ev('graveyard', 'hand')).length === 1);
  check('Brownscale: library to hand does not', fire(t, gb, ev('library', 'hand')).length === 0);
  check('Brownscale: another card does not', fire(t, gb, ev('graveyard', 'hand', bear(t, 0).instanceId)).length === 0);
  const life = t.P(0).life; resolveAll(t, fire(t, gb, ev('graveyard', 'hand'))); check('Brownscale: gain 2 life', t.P(0).life === life + 2);
}
{
  const t = base();
  const se = mk(t, 0, 'battlefield', SC('Sylvan Echoes', 'Enchantment', 'Whenever you clash and win, you may draw a card.'));
  check('clash won by me triggers', fire(t, se, { type: 'clash', playerId: me(t), controllerId: me(t), won: true }).length === 1);
  check('clash lost does not', fire(t, se, { type: 'clash', playerId: me(t), controllerId: me(t), won: false }).length === 0);
  check("the opponent's clash win does not", fire(t, se, { type: 'clash', playerId: opp(t), controllerId: opp(t), won: true }).length === 0);
  const ch = mk(t, 0, 'graveyard', SC('Critical Hit', 'Instant', 'Target creature gains double strike until end of turn.\nWhen you roll a natural 20, return this card from your graveyard to your hand.'));
  check('natural 20 triggers from the graveyard', fire(t, ch, { type: 'die-rolled', playerId: me(t), controllerId: me(t), result: 20, sides: 20 }).length === 1);
  check('a 19 does not', fire(t, ch, { type: 'die-rolled', playerId: me(t), controllerId: me(t), result: 19, sides: 20 }).length === 0);
  check('a 20 on a d6 cannot happen but a d100 roll of 20 does not count', fire(t, ch, { type: 'die-rolled', playerId: me(t), controllerId: me(t), result: 20, sides: 100 }).length === 0);
  resolveAll(t, fire(t, ch, { type: 'die-rolled', playerId: me(t), controllerId: me(t), result: 20, sides: 20 }));
  check('Critical Hit returns to hand', t.P(0).deck.hand.some(c => c.instanceId === ch.instanceId));
}
{
  const t = base();
  const sk = mk(t, 0, 'battlefield', SC('Skull Skaab', 'Creature — Zombie', 'Exploit\nWhenever a creature you control exploits a nontoken creature, create a 2/2 black Zombie creature token.', { p: 2, t: 2 }));
  const real = bear(t, 0, 'Real'), tok = bear(t, 0, 'Tok'); tok.token = true;
  const toGy = c => { const i = t.P(0).deck.battlefield.indexOf(c); t.P(0).deck.battlefield.splice(i, 1); if (!c.token) { t.P(0).deck.graveyard.push(c); c.zone = 'graveyard'; } };
  toGy(real); toGy(tok);
  check('Skull Skaab: exploiting a nontoken creature triggers', fire(t, sk, { type: 'exploited', sourceId: sk.instanceId, controllerId: me(t), playerId: me(t), sacrificedId: real.instanceId }).length === 1);
  check('Skull Skaab: exploiting a token does not', fire(t, sk, { type: 'exploited', sourceId: sk.instanceId, controllerId: me(t), playerId: me(t), sacrificedId: tok.instanceId }).length === 0);
}
{
  const t = base();
  const ng = mk(t, 0, 'battlefield', SC('Nullstone Gargoyle', 'Artifact Creature — Gargoyle', 'Flying\nWhenever the first noncreature spell of a turn is cast, counter that spell.', { p: 5, t: 4 }));
  const cast = (who, typeLine, name = 'Spell') => { const d = scryfallToDefinition(SC(name, typeLine, '', {})); const id = `b133-def-${++uid}`; t.game.cardDefinitions[id] = { ...d, definitionId: id, name }; const p = t.P(who); p.counters = p.counters || {}; (p.counters.castThisTurn = p.counters.castThisTurn || []).push({ typeLine, colors: [], manaValue: 1 }); return { type: 'spell-cast', sourceId: `sp${uid}`, definitionId: id, controllerId: p.playerId, typeLine, manaValue: 1 }; };
  check('Gargoyle: a creature spell does not trigger', fire(t, ng, cast(1, 'Creature — Bear')).length === 0);
  check('Gargoyle: the first noncreature spell triggers', fire(t, ng, cast(1, 'Instant')).length === 1);
  check('Gargoyle: the second noncreature spell does not', fire(t, ng, cast(0, 'Sorcery')).length === 0);
  t.game.turnNumber = 6;
  check('Gargoyle: next turn the first one triggers again', fire(t, ng, cast(0, 'Sorcery')).length === 1);
  const dr = mk(t, 0, 'battlefield', SC('Ichneumon Druid', 'Creature — Human Druid', 'Whenever an opponent casts an instant spell other than the first instant spell that player casts each turn, this creature deals 4 damage to that player.', { p: 1, t: 1 }));
  t.game.turnNumber = 7; for (const p of t.game.players) p.counters.castThisTurn = [];
  check('Druid: the first instant does not trigger', fire(t, dr, cast(1, 'Instant')).length === 0);
  const tr = fire(t, dr, cast(1, 'Instant'));
  check('Druid: the second instant triggers', tr.length === 1);
  check('Druid: a sorcery does not', fire(t, dr, cast(1, 'Sorcery')).length === 0);
  check('Druid: my own instants do not', fire(t, dr, cast(0, 'Instant')).length === 0 && fire(t, dr, cast(0, 'Instant')).length === 0);
  const life = t.P(1).life; resolveAll(t, tr); check('Druid: 4 damage to the caster', t.P(1).life === life - 4, `${life} -> ${t.P(1).life}`);
  const kg = mk(t, 0, 'battlefield', SC('Dragonlord Kolaghan', 'Legendary Creature — Elder Dragon', 'Flying, haste\nWhenever an opponent casts a creature or planeswalker spell with the same name as a card in their graveyard, that player loses 10 life.', { p: 6, t: 6 }));
  const gyc = mk(t, 1, 'graveyard', SC('Grizzly', 'Creature — Bear', '', { p: 2, t: 2 }));
  check('Kolaghan: a creature with a graveyard twin triggers', fire(t, kg, { type: 'spell-cast', sourceId: 'spx', definitionId: gyc.definitionId, controllerId: opp(t), typeLine: 'Creature — Bear' }).length === 1);
  check('Kolaghan: a different creature does not', fire(t, kg, cast(1, 'Creature — Elf', 'Other')).length === 0);
  check("Kolaghan: my own spell does not", fire(t, kg, { type: 'spell-cast', sourceId: 'spy', definitionId: gyc.definitionId, controllerId: me(t), typeLine: 'Creature — Bear' }).length === 0);
}

section('permanents put into a graveyard, cards leaving a graveyard, creature hitting its owner');
{
  const t = base();
  const gone = (owner, c, ctrl = owner, extra = {}) => ({ type: 'leaves-battlefield', sourceId: c.instanceId, definitionId: c.definitionId, controllerId: t.P(ctrl).playerId, ownerId: t.P(owner).playerId, typeLine: t.game.cardDefinitions[c.definitionId].typeLine, destination: 'graveyard', ...extra });
  const liab = mk(t, 0, 'battlefield', SC('Liability', 'Enchantment', "Whenever a nontoken permanent is put into a player's graveyard from the battlefield, that player loses 1 life."));
  const mine = bear(t, 0), theirs = bear(t, 1), theirTok = bear(t, 1);
  check('Liability: a nontoken permanent triggers', fire(t, liab, gone(1, theirs)).length === 1);
  check('Liability: a token does not', fire(t, liab, gone(1, theirTok, 1, { token: true })).length === 0);
  check('Liability: going to exile does not', fire(t, liab, gone(1, theirs, 1, { destination: 'exile' })).length === 0);
  let life = t.P(1).life; resolveAll(t, fire(t, liab, gone(1, theirs))); check("Liability: the graveyard's owner loses 1", t.P(1).life === life - 1 && t.P(0).life === 40, `${life} -> ${t.P(1).life}`);
  life = t.P(1).life; resolveAll(t, fire(t, liab, gone(1, theirs, 0))); check('Liability: owner (not controller) loses it when I controlled their card', t.P(1).life === life - 1 && t.P(0).life === 40);
  const pat = mk(t, 0, 'battlefield', SC('Patron of the Nezumi', 'Legendary Creature — Spirit', "Whenever a permanent is put into an opponent's graveyard, that player loses 1 life.", { p: 3, t: 3 }));
  check("Patron: an opponent's permanent triggers (token too)", fire(t, pat, gone(1, theirTok, 1, { token: true })).length === 1);
  check('Patron: my own does not', fire(t, pat, gone(0, mine)).length === 0);
  life = t.P(1).life; resolveAll(t, fire(t, pat, gone(1, theirs))); check('Patron: that player loses 1', t.P(1).life === life - 1);
  const ko = mk(t, 0, 'battlefield', SC('Kothophed, Soul Hoarder', 'Legendary Creature — Demon', 'Flying\nWhenever a permanent owned by another player is put into a graveyard from the battlefield, you draw a card and you lose 1 life.', { p: 6, t: 6 }));
  check('Kothophed: a permanent someone else owns triggers', fire(t, ko, gone(1, theirs)).length === 1);
  check('Kothophed: my own does not', fire(t, ko, gone(0, mine)).length === 0);
  const yo = mk(t, 0, 'battlefield', SC('Yomiji, Who Bars the Way', 'Legendary Creature — Spirit', "Whenever a legendary permanent other than Yomiji is put into a graveyard from the battlefield, return that card to its owner's hand.", { p: 4, t: 4 }));
  const leg = bear(t, 1, 'Legend', 'Legendary Creature — Elf');
  check('Yomiji: a legendary permanent triggers', fire(t, yo, gone(1, leg)).length === 1);
  check('Yomiji: a plain creature does not', fire(t, yo, gone(1, theirs)).length === 0);
  check('Yomiji: Yomiji itself does not', fire(t, yo, gone(0, yo)).length === 0);
  const lf = mk(t, 0, 'battlefield', SC('Long Feng, Grand Secretariat', 'Legendary Creature — Human Advisor', 'Whenever another creature you control or a land you control is put into a graveyard from the battlefield, put a +1/+1 counter on target creature you control.', { p: 2, t: 2 }));
  const land = mk(t, 0, 'battlefield', SC('Plains', 'Basic Land — Plains'));
  check('Long Feng: another creature of mine triggers', fire(t, lf, gone(0, mine)).length === 1);
  check('Long Feng: a land of mine triggers', fire(t, lf, gone(0, land)).length === 1);
  check("Long Feng: an opponent's creature does not", fire(t, lf, gone(1, theirs)).length === 0);
  check('Long Feng: itself does not', fire(t, lf, gone(0, lf)).length === 0);
}
{
  const t = base();
  const co = mk(t, 0, 'battlefield', SC('Compost', 'Enchantment', "Whenever a black card is put into an opponent's graveyard from anywhere, you may draw a card."));
  const blk = mk(t, 1, 'graveyard', SC('Black Bear', 'Creature — Bear', '', { p: 2, t: 2, colors: ['B'] })), grn = mk(t, 1, 'graveyard', SC('Green Bear', 'Creature — Bear', '', { p: 2, t: 2, colors: ['G'] })), mineB = mk(t, 0, 'graveyard', SC('My Black', 'Creature — Bear', '', { p: 2, t: 2, colors: ['B'] }));
  const gy = (c, who) => ({ type: 'put-into-graveyard', sourceId: c.instanceId, definitionId: c.definitionId, ownerId: t.P(who).playerId, playerId: t.P(who).playerId, typeLine: 'Creature — Bear' });
  check("Compost: a black card in the opponent's graveyard triggers", fire(t, co, gy(blk, 1)).length === 1);
  check('Compost: a green card does not', fire(t, co, gy(grn, 1)).length === 0);
  check('Compost: my own graveyard does not', fire(t, co, gy(mineB, 0)).length === 0);
}
{
  const t = base();
  const di = mk(t, 0, 'battlefield', SC("Dredger's Insight", 'Enchantment', 'Whenever one or more artifact and/or creature cards leave your graveyard, you gain 1 life.'));
  const c1 = mk(t, 0, 'graveyard', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), l1 = mk(t, 0, 'graveyard', SC('Land', 'Land')), o1 = mk(t, 1, 'graveyard', SC('Their Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const out = (c, who, to = 'exile') => ({ type: 'zone-change', sourceId: c.instanceId, definitionId: c.definitionId, from: 'graveyard', to, controllerId: t.P(who).playerId, ownerId: t.P(who).playerId, typeLine: t.game.cardDefinitions[c.definitionId].typeLine });
  check('Dredger\'s Insight: my creature card leaving triggers', fire(t, di, out(c1, 0)).length === 1);
  check('Dredger\'s Insight: a land card does not', fire(t, di, out(l1, 0)).length === 0);
  check("Dredger's Insight: an opponent's graveyard does not", fire(t, di, out(o1, 1)).length === 0);
  const et = mk(t, 0, 'graveyard', SC("Erebos's Titan", 'Creature — Giant', "As long as your opponents control no creatures, this creature has indestructible.\nWhenever a creature card leaves an opponent's graveyard, you may discard a card. If you do, return this card from your graveyard to your hand.", { p: 5, t: 5 }));
  check("Erebos's Titan: from my graveyard, an opponent's creature card leaving triggers", fire(t, et, out(o1, 1)).length === 1);
  check("Erebos's Titan: my own creature card leaving does not", fire(t, et, out(c1, 0)).length === 0);
  const tv = mk(t, 0, 'battlefield', SC('Thran Vigil', 'Enchantment', 'Whenever one or more artifact and/or creature cards leave your graveyard during your turn, put a +1/+1 counter on target creature you control.'));
  t.game.activePlayerId = opp(t);
  check("Thran Vigil: on the opponent's turn does not trigger", fire(t, tv, out(c1, 0)).length === 0);
  t.game.activePlayerId = me(t);
  check('Thran Vigil: on my turn triggers', fire(t, tv, out(c1, 0)).length === 1);
}
{
  const t = base();
  const beast = mk(t, 0, 'battlefield', SC('The Beast, Deathless Prince', 'Legendary Creature — Demon', 'Whenever a creature deals combat damage to its owner, untap The Beast and draw a card.', { p: 6, t: 6 }));
  const stolen = bear(t, 1, 'Stolen'); stolen.ownerId = opp(t); stolen.controllerId = me(t);
  check("a creature hitting its owner (I control the opponent's creature) triggers", fire(t, beast, { type: 'combat-damage-player', sourceId: stolen.instanceId, controllerId: me(t), playerId: opp(t), amount: 2 }).length === 1);
  check('a creature hitting someone else does not', fire(t, beast, { type: 'combat-damage-player', sourceId: bear(t, 0).instanceId, controllerId: me(t), playerId: opp(t), amount: 2 }).length === 0);
}

done();
