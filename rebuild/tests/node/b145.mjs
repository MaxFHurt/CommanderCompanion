// Phase 14 batch 14 (C): trigger wordings the game parsed but never fired (effects-b124C.js), played through queueTriggers +
// resolveTrigger with the engine's own trigger bindings.   node tests/node/b145.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(145);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { queueTriggers, resolveTrigger, auditTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { effectivePower } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b145-def-${++uid}`;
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
const clear = t => { t.game.pendingTriggers = []; };
const ON = t => e => queueTriggers(t.game, e);
/** queue the event, then resolve every trigger it queued with the engine's own bindings; returns the triggers. */
function fire(t, event, { resolve = true } = {}) {
  clear(t);
  const queued = queueTriggers(t.game, event) || [];
  const all = [...queued];
  if (resolve) for (let tr; (tr = t.game.pendingTriggers.shift());) { resolveTrigger(t.game, tr, { ...triggerBindings(t.game, tr), onEvent: ON(t) }); if (!queued.includes(tr)) all.push(tr); }
  return resolve ? all : queued;
}
const fires = (type, text, x = { p: 2, t: 2 }) => auditTriggers(scryfallToDefinition(SC('Test Card', type, text, x))).map(a => a.fires);
const life = (t, i) => t.P(i).life;
const alive = (t, i, c) => t.P(i).deck.battlefield.some(x => x.instanceId === c.instanceId);

section('wordings that fire');
for (const [type, s] of [
  ['Artifact', 'Whenever a spell or ability causes a player to shuffle their library, this artifact deals 2 damage to that player.'],
  ['Creature — Human Assassin', 'Whenever a creature or planeswalker an opponent controls with a bounty counter on it is dealt damage, destroy it.'],
  ['Enchantment — Aura', 'Whenever a creature deals damage to enchanted planeswalker, destroy that creature.'],
  ['Legendary Artifact Creature — Human Villain', 'Whenever Test Card deals damage to a Spider, destroy that creature.'],
  ['Legendary Creature — Human Mercenary', 'Whenever a creature an opponent controls with power or toughness 1 or less blocks, Test Card deals 1 damage to that creature\'s controller.'],
  ['Enchantment — Class', 'Whenever one or more of your opponents are attacked, up to one target attacking creature gets +1/+1 until end of turn.'],
  ['Enchantment', 'Whenever a source of the chosen color deals damage to you, you may pay {1}. If you do, target player loses 1 life and you gain 1 life.'],
  ['Enchantment', 'Whenever a creature of the chosen color deals damage to you or a white creature you control, this enchantment deals that much damage to that creature.'],
  ['Creature — Beholder Skeleton', 'Whenever an attacking creature you control or a blocking creature an opponent controls dies, create a 2/2 black Zombie creature token.'],
  ['Creature — Dragon', 'Whenever a nonland permanent an opponent owns enters the battlefield under your control, they lose life equal to its mana value.'],
  ['Legendary Creature — Human Boar', 'Whenever a creature you control with a mana ability attacks, untap it.'],
  ['Enchantment — Aura', "Whenever a creature you control that's enchanted becomes blocked, it gets +1/+1 until end of turn for each creature blocking it."],
  ['Creature — Human Knight', 'Whenever Test Card deals damage to one or more creatures, investigate.'],
  ['Legendary Creature — Fox', 'Whenever an opponent attacks one or more planeswalkers you control, put a loyalty counter on each planeswalker you control.'],
  ['Legendary Creature — Avatar Horror', 'Whenever a commander an opponent controls dies, the Ring tempts you.'],
]) check(`fires: ${s.split(',')[0]}`, fires(type, s).every(Boolean), JSON.stringify(fires(type, s)));

section('Psychogenic Probe: any shuffle, damage to the shuffled player');
{
  const t = base();
  mk(t, 0, 'battlefield', SC('Psychogenic Probe', 'Artifact', 'Whenever a spell or ability causes a player to shuffle their library, this artifact deals 2 damage to that player.'));
  const me = t.P(0).playerId, opp = t.P(1).playerId;
  const a = life(t, 0), b = life(t, 1);
  check('an opponent shuffles: the opponent takes 2', fire(t, { type: 'library-shuffled', playerId: opp, controllerId: opp }).length === 1 && life(t, 1) === b - 2 && life(t, 0) === a);
  check('its own controller shuffles: they take 2 (any player)', fire(t, { type: 'library-shuffled', playerId: me, controllerId: me }).length === 1 && life(t, 0) === a - 2);
  check('a library search without shuffle does not trigger', fire(t, { type: 'library-searched', playerId: opp, controllerId: opp }).length === 0);
}

section('Termination Facilitator: damage to an opponent\'s permanent with a bounty counter');
{
  const t = base();
  mk(t, 0, 'battlefield', SC('Termination Facilitator', 'Creature — Human Assassin', 'Whenever a creature or planeswalker an opponent controls with a bounty counter on it is dealt damage, destroy it.', { p: 2, t: 2 }));
  const bounty = mk(t, 1, 'battlefield', SC('Bounty Bear', 'Creature — Bear', '', { p: 2, t: 6 })); bounty.counters = { bounty: 1 };
  const plain = mk(t, 1, 'battlefield', SC('Plain Bear', 'Creature — Bear', '', { p: 2, t: 6 }));
  const mine = mk(t, 0, 'battlefield', SC('My Bear', 'Creature — Bear', '', { p: 2, t: 6 })); mine.counters = { bounty: 1 };
  const src = mk(t, 0, 'battlefield', SC('Pinger', 'Creature — Elf', '', { p: 1, t: 1 }));
  const dmg = (target, type = 'damage-permanent') => ({ type, targetId: target.instanceId, amount: 1, sourceId: src.instanceId, controllerId: t.P(0).playerId });
  check('damaged opposing creature with a bounty counter: destroyed (it = the damaged creature)', fire(t, dmg(bounty)).length === 1 && !alive(t, 1, bounty) && alive(t, 0, src));
  check('combat damage reads the same way', (() => { const b2 = mk(t, 1, 'battlefield', SC('Bounty Two', 'Creature — Bear', '', { p: 2, t: 6 })); b2.counters = { bounty: 2 }; return fire(t, dmg(b2, 'combat-damage-creature')).length === 1 && !alive(t, 1, b2); })());
  check('no bounty counter: nothing', fire(t, dmg(plain)).length === 0 && alive(t, 1, plain));
  check('a bounty creature you control: nothing (an opponent controls)', fire(t, dmg(mine)).length === 0 && alive(t, 0, mine));
  check('zero damage: nothing', fire(t, { ...dmg(bounty), amount: 0 }).length === 0);
}

section("Liliana's Talent: a creature deals damage to the enchanted planeswalker");
{
  const t = base();
  const pw = mk(t, 0, 'battlefield', SC('Test Walker', 'Legendary Planeswalker — Jace', '', {}));
  const talent = mk(t, 0, 'battlefield', SC("Liliana's Talent", 'Enchantment — Aura', 'Enchant planeswalker\nWhenever a creature deals damage to enchanted planeswalker, destroy that creature.')); talent.attachedTo = pw.instanceId;
  const other = mk(t, 0, 'battlefield', SC('Other Walker', 'Legendary Planeswalker — Jace', ''));
  const atk = mk(t, 1, 'battlefield', SC('Attacker', 'Creature — Goblin', '', { p: 3, t: 3 }));
  const bystander = mk(t, 1, 'battlefield', SC('Bystander', 'Creature — Goblin', '', { p: 3, t: 3 }));
  const ev = (target, type = 'combat-damage-creature') => ({ type, targetId: target.instanceId, amount: 3, sourceId: atk.instanceId, controllerId: t.P(1).playerId });
  check('the damaging creature is destroyed (not the planeswalker, not another creature)', fire(t, ev(pw)).length === 1 && !alive(t, 1, atk) && alive(t, 1, bystander) && alive(t, 0, pw));
  const atk2 = mk(t, 1, 'battlefield', SC('Attacker Two', 'Creature — Goblin', '', { p: 3, t: 3 }));
  check('damage to another planeswalker: nothing', fire(t, { ...ev(other), sourceId: atk2.instanceId }).length === 0 && alive(t, 1, atk2));
  const pinger = mk(t, 1, 'battlefield', SC('Bolt Rock', 'Artifact', ''));
  check('damage from a non-creature source: nothing', fire(t, { type: 'damage-permanent', targetId: pw.instanceId, amount: 2, sourceId: pinger.instanceId, controllerId: t.P(1).playerId }).length === 0);
}

section('Spider-Slayer: damage to a Spider');
{
  const t = base();
  const slayer = mk(t, 0, 'battlefield', SC('Spider-Slayer, Hatred Honed', 'Legendary Artifact Creature — Human Villain', 'Whenever Spider-Slayer deals damage to a Spider, destroy that creature.', { p: 4, t: 4 }));
  const spider = mk(t, 1, 'battlefield', SC('Web Spinner', 'Creature — Spider Hero', '', { p: 1, t: 9 }));
  const bear = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 9 }));
  const ev = (target, sourceId = slayer.instanceId, type = 'combat-damage-creature') => ({ type, targetId: target.instanceId, amount: 4, sourceId, controllerId: t.P(0).playerId });
  check('Spider dealt damage by Spider-Slayer: destroyed', fire(t, ev(spider)).length === 1 && !alive(t, 1, spider) && alive(t, 0, slayer));
  check('a non-Spider: nothing', fire(t, ev(bear)).length === 0 && alive(t, 1, bear));
  const spider2 = mk(t, 1, 'battlefield', SC('Web Two', 'Creature — Spider', '', { p: 1, t: 9 }));
  check('Spider damaged by another source: nothing', fire(t, ev(spider2, bear.instanceId)).length === 0 && alive(t, 1, spider2));
  check('noncombat damage by Spider-Slayer also triggers', fire(t, ev(spider2, slayer.instanceId, 'damage-permanent')).length === 1 && !alive(t, 1, spider2));
}

section('Tetsuko Umezawa: a small creature blocks');
{
  const t = base();
  const tet = mk(t, 0, 'battlefield', SC('Tetsuko Umezawa, Pursuer', 'Legendary Creature — Human Mercenary', "Whenever a creature an opponent controls with power or toughness 1 or less blocks, Tetsuko Umezawa deals 1 damage to that creature's controller.", { p: 1, t: 4 }));
  const small = mk(t, 1, 'battlefield', SC('Small', 'Creature — Elf', '', { p: 1, t: 4 }));
  const thin = mk(t, 1, 'battlefield', SC('Thin', 'Creature — Elf', '', { p: 4, t: 1 }));
  const big = mk(t, 1, 'battlefield', SC('Big', 'Creature — Ogre', '', { p: 4, t: 4 }));
  const mine = mk(t, 0, 'battlefield', SC('Mine Small', 'Creature — Elf', '', { p: 1, t: 1 }));
  const blocks = (b, atk, ctl) => ({ type: 'blocks', blockerId: b.instanceId, attackerId: atk.instanceId, sourceId: b.instanceId, controllerId: t.P(ctl).playerId });
  const l0 = life(t, 0), l1 = life(t, 1);
  check('power 1 blocker: its controller takes 1 (not the attacker\'s controller)', fire(t, blocks(small, tet, 1)).length === 1 && life(t, 1) === l1 - 1 && life(t, 0) === l0);
  check('toughness 1 blocker: triggers', fire(t, blocks(thin, mine, 1)).length === 1 && life(t, 1) === l1 - 2);
  check('4/4 blocker: nothing', fire(t, blocks(big, tet, 1)).length === 0);
  check('your own small blocker: nothing', fire(t, blocks(mine, small, 0)).length === 0);
}

section('Party Dude: an opponent is attacked');
{
  const t = base();
  const dude = mk(t, 0, 'battlefield', SC('Party Dude', 'Enchantment — Class', 'Whenever one or more of your opponents are attacked, up to one target attacking creature gets +1/+1 until end of turn.'));
  const atk = mk(t, 1, 'battlefield', SC('Raider', 'Creature — Goblin', '', { p: 2, t: 2 }));
  const me = t.P(0).playerId, opp = t.P(1).playerId;
  const decl = (controllerId, attacks) => ({ type: 'attackers-declared', controllerId, attackers: attacks.map(a => a.id), defenders: [...new Set(attacks.map(a => a.defenderId))], attacks });
  check('I attack an opponent: triggers', fire(t, decl(me, [{ id: 'a1', defenderId: opp, targetId: null }]), { resolve: false }).length === 1);
  check('an opponent attacks another opponent of mine / me: attacking me alone is not "your opponents are attacked"', fire(t, decl(opp, [{ id: atk.instanceId, defenderId: me, targetId: null }]), { resolve: false }).length === 0);
  check('only a planeswalker they control is attacked: nothing', fire(t, decl(me, [{ id: 'a1', defenderId: opp, targetId: 'pw1' }]), { resolve: false }).length === 0);
}

section('Sauron: a commander an opponent controls dies');
{
  const t = base();
  const sauron = mk(t, 0, 'battlefield', SC('Sauron, Lord of the Rings', 'Legendary Creature — Avatar Horror', 'Whenever a commander an opponent controls dies, the Ring tempts you.', { p: 7, t: 6 }));
  const cmdr = mk(t, 1, 'battlefield', SC('Their General', 'Legendary Creature — Human', '', { p: 2, t: 2 }));
  const grunt = mk(t, 1, 'battlefield', SC('Their Grunt', 'Creature — Human', '', { p: 2, t: 2 }));
  const mine = mk(t, 0, 'battlefield', SC('My General', 'Legendary Creature — Human', '', { p: 2, t: 2 }));
  t.P(1).commanders = [{ cardId: cmdr.definitionId }]; t.P(0).commanders = [{ cardId: mine.definitionId }];
  const dies = (c, ctl) => ({ type: 'dies', sourceId: c.instanceId, definitionId: c.definitionId, controllerId: t.P(ctl).playerId, ownerId: t.P(ctl).playerId, typeLine: 'Legendary Creature — Human' });
  check("an opponent's commander dies: triggers", fire(t, dies(cmdr, 1), { resolve: false }).length === 1);
  check("an opponent's ordinary creature: nothing", fire(t, dies(grunt, 1), { resolve: false }).length === 0);
  check('my own commander: nothing', fire(t, dies(mine, 0), { resolve: false }).length === 0);
}

section("Mangara's Equity: choose black or red as it enters; a creature of that colour deals damage to you or a white creature");
{
  const t = base();
  const eq = mk(t, 0, 'battlefield', SC("Mangara's Equity", 'Enchantment', 'As this enchantment enters, choose black or red.\nWhenever a creature of the chosen color deals damage to you or a white creature you control, this enchantment deals that much damage to that creature.')); eq.chosenColor = 'R';
  const red = mk(t, 1, 'battlefield', SC('Red Ogre', 'Creature — Ogre', '', { p: 3, t: 5, colors: ['R'] }));
  const green = mk(t, 1, 'battlefield', SC('Green Ogre', 'Creature — Ogre', '', { p: 3, t: 5, colors: ['G'] }));
  const whiteMine = mk(t, 0, 'battlefield', SC('White Knight', 'Creature — Knight', '', { p: 2, t: 6, colors: ['W'] }));
  const blueMine = mk(t, 0, 'battlefield', SC('Blue Wizard', 'Creature — Wizard', '', { p: 2, t: 6, colors: ['U'] }));
  const me = t.P(0).playerId, opp = t.P(1).playerId;
  const dmgMe = (src, type = 'combat-damage-player') => ({ type, sourceId: src.instanceId, controllerId: opp, playerId: me, amount: 3 });
  const dmgCard = (src, tgt, type = 'combat-damage-creature') => ({ type, sourceId: src.instanceId, controllerId: opp, targetId: tgt.instanceId, amount: 3 });
  const dm = (c) => Number(c.damageMarked || 0);
  check('red creature hits me: it takes that much damage', fire(t, dmgMe(red)).length === 1 && dm(red) === 3 && dm(green) === 0);
  check('green creature hits me: nothing', fire(t, dmgMe(green)).length === 0);
  check('red creature hits my white creature: it (not the white creature) takes 3', (() => { red.damageMarked = 0; return fire(t, dmgCard(red, whiteMine)).length === 1 && dm(red) === 3 && dm(whiteMine) === 0; })());
  check('red creature hits my blue creature: nothing', fire(t, dmgCard(red, blueMine)).length === 0);
  check('red creature hits their own white creature: nothing (it must be mine)', (() => { const w = mk(t, 1, 'battlefield', SC('Their Knight', 'Creature — Knight', '', { p: 2, t: 6, colors: ['W'] })); return fire(t, dmgCard(red, w)).length === 0; })());
}

section('Circle of Affliction: damage to you from a source of the chosen colour');
{
  const t = base();
  const circ = mk(t, 0, 'battlefield', SC('Circle of Affliction', 'Enchantment', 'As this enchantment enters, choose a color.\nWhenever a source of the chosen color deals damage to you, you may pay {1}. If you do, target player loses 1 life and you gain 1 life.')); circ.chosenColor = 'B';
  const black = mk(t, 1, 'battlefield', SC('Black Imp', 'Creature — Imp', '', { p: 1, t: 1, colors: ['B'] }));
  const white = mk(t, 1, 'battlefield', SC('White Imp', 'Creature — Imp', '', { p: 1, t: 1, colors: ['W'] }));
  const bolt = mk(t, 1, 'graveyard', SC('Dark Bolt', 'Instant', 'Dark Bolt deals 2 damage to target player.', { colors: ['B'] }));
  const me = t.P(0).playerId, opp = t.P(1).playerId;
  const ev = (src, playerId = me, type = 'combat-damage-player') => ({ type, sourceId: src.instanceId, controllerId: opp, playerId, amount: 1 });
  check('black creature deals combat damage to me: triggers', fire(t, ev(black), { resolve: false }).length === 1);
  check('a black spell deals damage to me: triggers', fire(t, ev(bolt, me, 'damage-player'), { resolve: false }).length === 1);
  check('white creature: nothing', fire(t, ev(white), { resolve: false }).length === 0);
  check('black creature damages the opponent, not me: nothing', fire(t, ev(black, opp), { resolve: false }).length === 0);
}

section('Death Tyrant: an attacking creature of mine or a blocking creature of an opponent dies');
{
  const t = base();
  mk(t, 0, 'battlefield', SC('Death Tyrant', 'Creature — Beholder Skeleton', 'Negative Energy Cone — Whenever an attacking creature you control or a blocking creature an opponent controls dies, create a 2/2 black Zombie creature token.', { p: 3, t: 3 }));
  const myAtk = mk(t, 0, 'battlefield', SC('My Attacker', 'Creature — Elf', '', { p: 2, t: 2 }));
  const myIdle = mk(t, 0, 'battlefield', SC('My Idler', 'Creature — Elf', '', { p: 2, t: 2 }));
  const theirBlk = mk(t, 1, 'battlefield', SC('Their Blocker', 'Creature — Elf', '', { p: 2, t: 2 }));
  const theirIdle = mk(t, 1, 'battlefield', SC('Their Idler', 'Creature — Elf', '', { p: 2, t: 2 }));
  const theirAtk = mk(t, 1, 'battlefield', SC('Their Attacker', 'Creature — Elf', '', { p: 2, t: 2 }));
  const me = t.P(0).playerId, opp = t.P(1).playerId;
  t.game.combatState = { attackers: [{ instanceId: myAtk.instanceId, playerId: me, defenderId: opp }], defenders: [opp], blocks: { [opp]: { confirmed: true, assignments: [{ blockerId: theirBlk.instanceId, attackerId: myAtk.instanceId }] } }, damage: [], waitingFor: null, resolved: false };
  const dies = (c, ctl) => ({ type: 'dies', sourceId: c.instanceId, definitionId: c.definitionId, controllerId: t.P(ctl).playerId, ownerId: t.P(ctl).playerId, typeLine: 'Creature — Elf' });
  const tokens = () => t.P(0).deck.battlefield.filter(c => c.token).length;
  const n0 = tokens();
  check('my attacking creature dies: a Zombie token', fire(t, dies(myAtk, 0)).length === 1 && tokens() === n0 + 1);
  check('an opponent\'s blocking creature dies: triggers', fire(t, dies(theirBlk, 1), { resolve: false }).length === 1);
  check('my creature that is not attacking: nothing', fire(t, dies(myIdle, 0), { resolve: false }).length === 0);
  check('an opponent\'s creature that is not blocking: nothing', fire(t, dies(theirIdle, 1), { resolve: false }).length === 0);
  check('an opponent\'s attacking creature is not a blocker: nothing', (() => { t.game.combatState.attackers.push({ instanceId: theirAtk.instanceId, playerId: opp, defenderId: me }); return fire(t, dies(theirAtk, 1), { resolve: false }).length === 0; })());
  { // the real path: a destroy spell resolves while the creature is attacking
    const victim = mk(t, 0, 'battlefield', SC('Doomed Attacker', 'Creature — Elf', '', { p: 2, t: 2 }));
    t.game.combatState.attackers.push({ instanceId: victim.instanceId, playerId: me, defenderId: opp });
    clear(t); const n = tokens();
    applyEffects(t.game, opp, compileEffectText('Destroy target creature.').effects, { sourceId: null, target0: victim.instanceId, onEvent: ON(t) });
    check('a destroyed attacker queues the trigger', (t.game.pendingTriggers || []).some(x => x.sourceName === 'Death Tyrant') && !alive(t, 0, victim), JSON.stringify((t.game.pendingTriggers || []).map(x => x.sourceName)));
    clear(t);
  }
  t.game.combatState = null;
  check('outside combat: nothing', fire(t, dies(myAtk, 0), { resolve: false }).length === 0);
}

section('Brainstealer Dragon: a nonland permanent an opponent owns enters under your control');
{
  const t = base();
  mk(t, 0, 'battlefield', SC('Brainstealer Dragon', 'Creature — Dragon', 'Whenever a nonland permanent an opponent owns enters the battlefield under your control, they lose life equal to its mana value.', { p: 4, t: 4 }));
  const stolen = mk(t, 0, 'battlefield', SC('Stolen Ogre', 'Creature — Ogre', '', { p: 3, t: 3 })); t.game.cardDefinitions[stolen.definitionId].manaValue = 4; stolen.ownerId = t.P(1).playerId;
  const land = mk(t, 0, 'battlefield', SC('Stolen Swamp', 'Basic Land — Swamp', '')); land.ownerId = t.P(1).playerId;
  const mine = mk(t, 0, 'battlefield', SC('My Elf', 'Creature — Elf', '', { p: 1, t: 1 })); t.game.cardDefinitions[mine.definitionId].manaValue = 2;
  const me = t.P(0).playerId, opp = t.P(1).playerId;
  const enter = (c, ownerId, extra = {}) => ({ type: 'enters-battlefield', sourceId: c.instanceId, definitionId: c.definitionId, controllerId: me, ownerId, typeLine: t.game.cardDefinitions[c.definitionId].typeLine, ...extra });
  const l0 = life(t, 0), l1 = life(t, 1);
  check('their permanent enters under my control: its owner loses life equal to its mana value (not me)', fire(t, enter(stolen, opp)).length === 1 && life(t, 1) === l1 - 4 && life(t, 0) === l0);
  check('a land: nothing', fire(t, enter(land, opp), { resolve: false }).length === 0);
  check('my own permanent: nothing', fire(t, enter(mine, me), { resolve: false }).length === 0);
  check('a token: nothing', fire(t, enter(stolen, opp, { token: true }), { resolve: false }).length === 0);
}

section('Raggadragga: a creature with a mana ability attacks');
{
  const t = base();
  mk(t, 0, 'battlefield', SC('Raggadragga, Goreguts Boss', 'Legendary Creature — Human Boar', 'Whenever a creature you control with a mana ability attacks, untap it.', { p: 3, t: 3 }));
  const elf = mk(t, 0, 'battlefield', SC('Llanowar Elves', 'Creature — Elf Druid', '{T}: Add {G}.', { p: 1, t: 1 })); elf.tapped = true;
  const bear = mk(t, 0, 'battlefield', SC('Grizzly Bears', 'Creature — Bear', '', { p: 2, t: 2 })); bear.tapped = true;
  const draw = mk(t, 0, 'battlefield', SC('Looter', 'Creature — Human', '{T}: Draw a card, then discard a card.', { p: 1, t: 1 })); draw.tapped = true;
  const theirs = mk(t, 1, 'battlefield', SC('Their Elf', 'Creature — Elf Druid', '{T}: Add {G}.', { p: 1, t: 1 })); theirs.tapped = true;
  const atk = (c) => ({ type: 'attacks', sourceId: c.instanceId, controllerId: c.controllerId || t.P(c === theirs ? 1 : 0).playerId, defenderId: t.P(1).playerId, targetId: null });
  check('my mana-ability creature attacks: it (the attacker) untaps', fire(t, atk(elf)).length === 1 && !elf.tapped);
  check('a creature without a mana ability: nothing', fire(t, atk(bear)).length === 0 && bear.tapped);
  check('a non-mana activated ability: nothing', fire(t, atk(draw)).length === 0 && draw.tapped);
  check("an opponent's mana creature attacks: nothing", fire(t, { ...atk(theirs), controllerId: t.P(1).playerId }).length === 0 && theirs.tapped);
}

section("Beastmaster's Magemark: an enchanted creature of mine becomes blocked");
{
  const t = base();
  const mm = mk(t, 0, 'battlefield', SC("Beastmaster's Magemark", 'Enchantment — Aura', "Enchant creature\nWhenever a creature you control that's enchanted becomes blocked, it gets +1/+1 until end of turn for each creature blocking it."));
  const hero = mk(t, 0, 'battlefield', SC('Enchanted Hero', 'Creature — Human', '', { p: 2, t: 2 })); mm.attachedTo = hero.instanceId;
  const plain = mk(t, 0, 'battlefield', SC('Plain Hero', 'Creature — Human', '', { p: 2, t: 2 }));
  const blk = mk(t, 1, 'battlefield', SC('Blocker', 'Creature — Ogre', '', { p: 1, t: 4 }));
  const blk2 = mk(t, 1, 'battlefield', SC('Blocker Two', 'Creature — Ogre', '', { p: 1, t: 4 }));
  const opp = t.P(1).playerId;
  const ev = (atk, b, again = false) => ({ type: 'blocks', blockerId: b.instanceId, attackerId: atk.instanceId, sourceId: b.instanceId, controllerId: opp, extraBlock: false, attackerAgain: again });
  check('the enchanted attacker becomes blocked: triggers once', fire(t, ev(hero, blk), { resolve: false }).length === 1);
  check('a second blocker on the same attacker: no second trigger', fire(t, ev(hero, blk2, true), { resolve: false }).length === 0);
  check('an unenchanted attacker: nothing', fire(t, ev(plain, blk), { resolve: false }).length === 0);
  // resolve with two blockers recorded: it (the attacker) gets +1/+1 for each blocker
  t.game.combatState = { attackers: [{ instanceId: hero.instanceId, playerId: t.P(0).playerId, defenderId: opp }], defenders: [opp], blocks: { [opp]: { confirmed: true, assignments: [{ blockerId: blk.instanceId, attackerId: hero.instanceId }, { blockerId: blk2.instanceId, attackerId: hero.instanceId }] } }, damage: [], waitingFor: null, resolved: false };
  const before = effectivePower(hero, t.game.cardDefinitions[hero.definitionId], t.game);
  fire(t, ev(hero, blk));
  check('it (the blocked creature, not a blocker) gets +2/+2 for two blockers', effectivePower(hero, t.game.cardDefinitions[hero.definitionId], t.game) === before + 2 && effectivePower(blk, t.game.cardDefinitions[blk.definitionId], t.game) === 1);
}

section("Briarbridge Patrol: this creature deals damage to one or more creatures");
{
  const t = base();
  const pat = mk(t, 0, 'battlefield', SC('Briarbridge Patrol', 'Creature — Human Knight', 'Whenever this creature deals damage to one or more creatures, investigate.', { p: 4, t: 3 }));
  const tgt = mk(t, 1, 'battlefield', SC('Target Bear', 'Creature — Bear', '', { p: 2, t: 9 }));
  const other = mk(t, 0, 'battlefield', SC('Other Elf', 'Creature — Elf', '', { p: 2, t: 2 }));
  const clues = () => t.P(0).deck.battlefield.filter(c => c.token && /Clue/.test(t.game.cardDefinitions[c.definitionId]?.name || c.name || '')).length;
  const c0 = t.P(0).deck.battlefield.length;
  check('combat damage to two creatures at once (one event): one Clue', fire(t, { type: 'combat-damage-dealt', sourceId: pat.instanceId, controllerId: t.P(0).playerId, amount: 4, to: ['creature'] }).length === 1 && t.P(0).deck.battlefield.length === c0 + 1);
  check('combat damage to a player only: nothing', fire(t, { type: 'combat-damage-dealt', sourceId: pat.instanceId, controllerId: t.P(0).playerId, amount: 4, to: ['player'] }, { resolve: false }).length === 0);
  check('another creature dealing combat damage to a creature: nothing', fire(t, { type: 'combat-damage-dealt', sourceId: other.instanceId, controllerId: t.P(0).playerId, amount: 2, to: ['creature'] }, { resolve: false }).length === 0);
  check('noncombat damage by it to a creature: triggers; to a player: nothing', fire(t, { type: 'damage-permanent', sourceId: pat.instanceId, targetId: tgt.instanceId, amount: 1, controllerId: t.P(0).playerId }, { resolve: false }).length === 1 && fire(t, { type: 'damage-player', sourceId: pat.instanceId, playerId: t.P(1).playerId, amount: 1, controllerId: t.P(0).playerId }, { resolve: false }).length === 0);
  check('the per-target combat event is not used (no double trigger)', fire(t, { type: 'combat-damage-creature', sourceId: pat.instanceId, targetId: tgt.instanceId, amount: 4, controllerId: t.P(0).playerId }, { resolve: false }).length === 0);
}

section('Mila, Crafty Companion: an opponent attacks one or more of my planeswalkers');
{
  const t = base();
  mk(t, 0, 'battlefield', SC('Mila, Crafty Companion', 'Legendary Creature — Fox', 'Whenever an opponent attacks one or more planeswalkers you control, put a loyalty counter on each planeswalker you control.', { p: 2, t: 2 }));
  const pw = mk(t, 0, 'battlefield', SC('Test Walker', 'Legendary Planeswalker — Jace', '')); pw.counters = { loyalty: 3 };
  const pw2 = mk(t, 0, 'battlefield', SC('Second Walker', 'Legendary Planeswalker — Jace', '')); pw2.counters = { loyalty: 5 };
  const theirPw = mk(t, 1, 'battlefield', SC('Their Walker', 'Legendary Planeswalker — Jace', ''));
  const me = t.P(0).playerId, opp = t.P(1).playerId;
  const decl = (controllerId, attacks) => ({ type: 'attackers-declared', controllerId, attackers: attacks.map(a => a.id), defenders: [...new Set(attacks.map(a => a.defenderId))], attacks });
  check('two attackers on one walker: a single trigger, a loyalty counter on each of my walkers', fire(t, decl(opp, [{ id: 'a', defenderId: me, targetId: pw.instanceId }, { id: 'b', defenderId: me, targetId: pw.instanceId }])).length === 1 && pw.counters.loyalty === 4 && pw2.counters.loyalty === 6);
  check('attacking me directly: nothing', fire(t, decl(opp, [{ id: 'a', defenderId: me, targetId: null }]), { resolve: false }).length === 0);
  check('their own planeswalker attacked (by me): nothing', fire(t, decl(me, [{ id: 'a', defenderId: opp, targetId: theirPw.instanceId }]), { resolve: false }).length === 0);
}

done();
