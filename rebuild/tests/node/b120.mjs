// Phase 14 batch 6, agent B (effects-b116B.js): "deals N damage to you unless you pay", "phases out unless you pay", "that much damage to that
// creature's controller", Role tokens, "return all instant and sorcery cards from your graveyard", "exile all creature cards from target
// player's graveyard". Each wording is played through the real engine, with a negative case where it matters.   node tests/node/b120.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { syncAttachments } from '../../src/game/attachments.js';
import { castText } from '../../src/game/ops.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { effectivePower, effectiveToughness, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b120-def-${++uid}`;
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
const bear = (t, i, name = 'Bear', p = 2, tough = 2) => mk(t, i, 'battlefield', SC(name, 'Creature — Bear', '', { p, t: tough }));
const def = (t, c) => t.game.cardDefinitions[c.definitionId];
const roles = (t, host) => t.game.players.flatMap(p => p.deck.battlefield).filter(c => c.attachedTo === host.instanceId && /Role/.test(def(t, c)?.typeLine || ''));
const auto = (name, type, text, x = {}) => { const d = scryfallToDefinition(SC(name, type, text, x)); return analyzeDefinitionSupport(/Instant|Sorcery/.test(type) ? { ...d, oracleText: castText(d.oracleText) } : d).fullyAutomated; };

section('"deals N damage to you unless you pay": the payment is the controller\'s choice');
{
  const r = comp('This creature deals 8 damage to you unless you pay {G}{G}{G}{G}.');
  check('compiles: may-pay (inverted) then damage to you', r.supported && r.effects[0].kind === 'may-pay' && r.effects[0].invert && r.effects[0].skip === 1 && r.effects[1].kind === 'damage' && r.effects[1].toController && r.effects[1].amount === 8, JSON.stringify(r.effects));
  for (const paid of [false, true]) {
    const t = base(), src = bear(t, 0, 'Force'), life = t.P(0).life, opp = t.P(1).life;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId, mayPaid: paid });
    check(paid ? 'paid: no damage' : 'unpaid: 8 damage to you, none to the opponent', paid ? t.P(0).life === life : t.P(0).life === life - 8 && t.P(1).life === opp, `${life} -> ${t.P(0).life}`);
  }
  check('Force of Nature and Minion of Tevesh Szat are fully automatic', auto('Force of Nature', 'Creature — Elemental', 'Trample\nAt the beginning of your upkeep, this creature deals 8 damage to you unless you pay {G}{G}{G}{G}.') && auto('Minion of Tevesh Szat', 'Creature — Demon Minion', 'At the beginning of your upkeep, this creature deals 2 damage to you unless you pay {B}{B}.\n{T}: Target creature gets +3/-2 until end of turn.'));
  check('a different target of the damage stays by hand', !comp('This creature deals 2 damage to each opponent unless you pay {2}.').supported);
}
{ // phasing out unless you pay (Vaporous Djinn)
  const r = comp('This creature phases out unless you pay {U}{U}.');
  check('phase-out compiles behind an inverted may-pay', r.supported && r.effects[0].kind === 'may-pay' && r.effects[0].invert && r.effects[1].kind === 'phase-out', JSON.stringify(r.effects));
  for (const paid of [false, true]) {
    const t = base(), src = bear(t, 0, 'Djinn');
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId, mayPaid: paid });
    const out = !t.P(0).deck.battlefield.includes(src) || !!src.phasedOut;
    check(paid ? 'paid: stays in play' : 'unpaid: phases out', out === !paid, `phasedOut=${src.phasedOut}`);
  }
  check('Vaporous Djinn is automatic', auto('Vaporous Djinn', 'Creature — Djinn', 'Flying\nAt the beginning of your upkeep, this creature phases out unless you pay {U}{U}.'));
}

section('"that much damage to that creature\'s controller"');
{
  const txt = "this enchantment deals that much damage to that creature's controller.";
  const r = comp(txt);
  check('Repercussion compiles', r.supported, JSON.stringify(r.effects));
  const t = base(), rep = mk(t, 0, 'battlefield', SC('Repercussion', 'Enchantment', "Whenever a creature is dealt damage, this enchantment deals that much damage to that creature's controller."));
  const mine = bear(t, 0, 'Mine'), foe = bear(t, 1, 'Foe', 4, 4);
  // damage to the opponent's creature: the OPPONENT takes it (not the source's controller, not the damaged creature's source)
  const ev = { type: 'damage-permanent', targetId: foe.instanceId, amount: 3, sourceId: mine.instanceId, controllerId: t.P(0).playerId };
  const b = triggerBindings(t.game, { sourceId: rep.instanceId, event: ev });
  const l0 = t.P(0).life, l1 = t.P(1).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { ...b });
  check('3 damage dealt to the opponent\'s creature: its controller loses 3, the Repercussion controller nothing', t.P(1).life === l1 - 3 && t.P(0).life === l0, `${l1} -> ${t.P(1).life}; ${l0} -> ${t.P(0).life}`);
  const ev2 = { type: 'damage-permanent', targetId: mine.instanceId, amount: 2, sourceId: foe.instanceId, controllerId: t.P(1).playerId };
  applyEffects(t.game, t.P(0).playerId, r.effects, { ...triggerBindings(t.game, { sourceId: rep.instanceId, event: ev2 }) });
  check('damage dealt to my own creature: I lose 2', t.P(0).life === l0 - 2 && t.P(1).life === l1 - 3, `${t.P(0).life} / ${t.P(1).life}`);
  // Binding Agony: the aura is on the damaged creature
  const aura = mk(t, 0, 'battlefield', SC('Binding Agony', 'Enchantment — Aura', "Whenever enchanted creature is dealt damage, this Aura deals that much damage to that creature's controller.")); aura.attachedTo = foe.instanceId;
  const l1b = t.P(1).life;
  applyEffects(t.game, t.P(0).playerId, comp("this Aura deals that much damage to that creature's controller.").effects, { ...triggerBindings(t.game, { sourceId: aura.instanceId, event: { type: 'damage-permanent', targetId: foe.instanceId, amount: 5, sourceId: mine.instanceId, controllerId: t.P(0).playerId } }) });
  check('Binding Agony: the enchanted creature\'s controller takes it', t.P(1).life === l1b - 5, `${l1b} -> ${t.P(1).life}`);
  // Backfire: the creature that dealt the damage to me; "that creature's controller" is its controller
  const bf = mk(t, 0, 'battlefield', SC('Backfire', 'Enchantment — Aura', "Enchant creature\nWhenever enchanted creature deals damage to you, this Aura deals that much damage to that creature's controller.")); bf.attachedTo = foe.instanceId;
  const l1c = t.P(1).life, l0c = t.P(0).life;
  applyEffects(t.game, t.P(0).playerId, comp("this Aura deals that much damage to that creature's controller.").effects, { ...triggerBindings(t.game, { sourceId: bf.instanceId, event: { type: 'damage-player', playerId: t.P(0).playerId, amount: 4, sourceId: foe.instanceId, controllerId: t.P(1).playerId } }) });
  check('Backfire: the creature\'s controller (the opponent) takes the 4, not me', t.P(1).life === l1c - 4 && t.P(0).life === l0c, `${l1c} -> ${t.P(1).life}; ${l0c} -> ${t.P(0).life}`);
  check('the three Auras/enchantments are automatic', auto('Repercussion', 'Enchantment', "Whenever a creature is dealt damage, this enchantment deals that much damage to that creature's controller.") && auto('Binding Agony', 'Enchantment — Aura', "Whenever enchanted creature is dealt damage, this Aura deals that much damage to that creature's controller.") && auto('Backfire', 'Enchantment — Aura', "Whenever enchanted creature deals damage to you, this Aura deals that much damage to that creature's controller."));
}

section('Role tokens');
{
  const r = comp('Create a Monster Role token attached to another target creature you control.');
  check('target form compiles with a "not this creature" target', r.supported && r.requirements[0].notSource && r.requirements[0].kind === 'target', JSON.stringify(r));
  const t = base(), host = bear(t, 0, 'Host');
  const before = [effectivePower(host, def(t, host), t.game), effectiveToughness(host, def(t, host), t.game)];
  run(t, 'Create a Monster Role token attached to target creature you control.', { target0: host.instanceId });
  syncAttachments(t.game);
  const rs = roles(t, host);
  check('one Monster Role attached', rs.length === 1 && /Aura/.test(def(t, rs[0]).typeLine) && /Role/.test(def(t, rs[0]).typeLine), JSON.stringify(rs.map(x => def(t, x).typeLine)));
  check('Monster: +1/+1 and trample', effectivePower(host, def(t, host), t.game) === before[0] + 1 && effectiveToughness(host, def(t, host), t.game) === before[1] + 1 && hasKeyword(host, def(t, host), 'trample', t.game), `${effectivePower(host, def(t, host), t.game)}`);
  run(t, 'Create a Royal Role token attached to target creature you control.', { target0: host.instanceId });
  syncAttachments(t.game);
  check('a second Role replaces the first (only one Role, now Royal)', roles(t, host).length === 1 && /Royal/.test(def(t, roles(t, host)[0]).name), JSON.stringify(roles(t, host).map(x => def(t, x).name)));
  check('Royal: +1/+1 (the Monster is gone, so no trample)', effectivePower(host, def(t, host), t.game) === before[0] + 1 && !hasKeyword(host, def(t, host), 'trample', t.game));
  run(t, 'Create a Sorcerer Role token attached to target creature you control.', { target0: host.instanceId });
  syncAttachments(t.game);
  check('Sorcerer: +1/+1 and the scry-on-attack ability is granted', effectivePower(host, def(t, host), t.game) === before[0] + 1 && (host.grantedText || []).some(x => /attacks, scry 1/.test(x)), JSON.stringify(host.grantedText));
  run(t, 'Create a Young Hero Role token attached to target creature you control.', { target0: host.instanceId });
  syncAttachments(t.game);
  check('Young Hero: no stat change, the attack ability is granted, the Sorcerer is gone', effectivePower(host, def(t, host), t.game) === before[0] && roles(t, host).length === 1 && (host.grantedText || []).some(x => /toughness is 3 or less/.test(x)) && !(host.grantedText || []).some(x => /scry/.test(x)), JSON.stringify(host.grantedText));
  // "another Role on it" is one YOU control: the opponent's Role on the same creature stays
  const foeHost = bear(t, 1, 'Foe host'), as = (i, text) => applyEffects(t.game, t.P(i).playerId, comp(text).effects, { sourceId: null, target0: foeHost.instanceId });
  as(1, 'Create a Monster Role token attached to target creature.');
  as(0, 'Create a Royal Role token attached to target creature.');
  check('my Royal does not remove the opponent\'s Monster: two Roles', roles(t, foeHost).length === 2, JSON.stringify(roles(t, foeHost).map(x => def(t, x).name)));
  as(1, 'Create a Young Hero Role token attached to target creature.');
  const names = roles(t, foeHost).map(x => def(t, x).name).sort();
  check('their new Role replaces their own Monster only: Royal (mine) and Young Hero remain', names.join() === 'Royal Role,Young Hero Role', names.join());
}
{ // optional target left empty / creature gone: no Role
  const t = base(), n0 = t.P(0).deck.battlefield.length;
  run(t, 'Create a Sorcerer Role token attached to up to one other target creature you control.', {});
  check('"up to one" with no target: no token', t.P(0).deck.battlefield.length === n0);
  const gone = bear(t, 0, 'Gone'); t.P(0).deck.battlefield.splice(t.P(0).deck.battlefield.indexOf(gone), 1);
  const n1 = t.P(0).deck.battlefield.length;
  run(t, 'Create a Monster Role token attached to target creature you control.', { target0: gone.instanceId });
  check('target no longer on the battlefield: no token', t.P(0).deck.battlefield.length === n1);
  const land = mk(t, 0, 'battlefield', SC('Plain', 'Land')); const n2 = t.P(0).deck.battlefield.length;
  run(t, 'Create a Monster Role token attached to it.', { target0: land.instanceId });
  check('"it" that is not a creature: no token', t.P(0).deck.battlefield.length === n2);
}
{ // "it" after an earlier instruction, and "it" for the permanent whose ability this is
  const t = base(), host = bear(t, 0, 'Rage target'), cmp = comp('Target creature gets +2/+0 until end of turn. Create a Monster Role token attached to it.');
  applyEffects(t.game, t.P(0).playerId, cmp.effects, { sourceId: null, [cmp.requirements[0].bind]: host.instanceId }); syncAttachments(t.game);
  check('Monstrous Rage: the Role goes on the targeted creature, which also gets +2/+0', roles(t, host).length === 1 && effectivePower(host, def(t, host), t.game) === 2 + 2 + 1, `${effectivePower(host, def(t, host), t.game)}`);
  const troll = bear(t, 0, 'Troll');
  run(t, 'Create a Monster Role token attached to it.', { sourceId: troll.instanceId, eventCard: troll.instanceId }); syncAttachments(t.game);
  check('Faunsbane Troll: the Role goes on the Troll itself', roles(t, troll).length === 1);
  const gy = mk(t, 0, 'graveyard', SC('Revived', 'Creature — Elf', '', { p: 1, t: 1, cmc: 2 }));
  const ret = comp('Return target creature card with mana value 3 or less from your graveyard to the battlefield. Create a Young Hero Role token attached to it.');
  applyEffects(t.game, t.P(0).playerId, ret.effects, { sourceId: null, [ret.requirements[0].bind]: gy.instanceId }); syncAttachments(t.game);
  const back = t.P(0).deck.battlefield.find(c => c.instanceId === gy.instanceId);
  check('Return Triumphant: the Role goes on the creature that came back', !!back && roles(t, back).length === 1);
  check('Wicked, Cursed and Virtuous Roles stay by hand', !comp('Create a Wicked Role token attached to up to one target creature you control.').supported && !comp('Create a Cursed Role token attached to it.').supported && !comp('Create a Virtuous Role token attached to another target creature you control.').supported);
}
{ // whole cards
  const roleText = 'If you control another Role on it, put that one into the graveyard.';
  check('Syr Armont-style trigger is automatic', auto('Armont', 'Legendary Creature — Human Knight', 'When Armont enters, create a Monster Role token attached to another target creature you control. (' + roleText + ')'));
  check('Charmed Clothier is automatic', auto('Clothier', 'Creature — Faerie Advisor', 'Flying\nWhen this creature enters, create a Royal Role token attached to another target creature you control.'));
  check('Embereth Veteran is automatic', auto('Veteran', 'Creature — Human Knight', '{1}, Sacrifice this creature: Create a Young Hero Role token attached to another target creature.'));
  check('Faunsbane Troll\'s enters trigger is automatic', auto('Troll', 'Creature — Troll', 'When this creature enters, create a Monster Role token attached to it.'));
}

section('graveyard sweeps');
{
  const txt = 'Return all instant and sorcery cards from your graveyard to your hand.';
  const t = base(), i = mk(t, 0, 'graveyard', SC('I', 'Instant')), s = mk(t, 0, 'graveyard', SC('S', 'Sorcery')), c = mk(t, 0, 'graveyard', SC('C', 'Creature — Bear', '', { p: 1, t: 1 })), oi = mk(t, 1, 'graveyard', SC('OppI', 'Instant'));
  const h = t.P(0).deck.hand.length; run(t, txt);
  const inHand = x => t.P(0).deck.hand.some(y => y.instanceId === x.instanceId);
  check('instant and sorcery come back, creature stays, the opponent\'s graveyard is untouched', inHand(i) && inHand(s) && !inHand(c) && t.P(0).deck.graveyard.some(y => y.instanceId === c.instanceId) && t.P(1).deck.graveyard.some(y => y.instanceId === oi.instanceId) && t.P(0).deck.hand.length === h + 2, `${t.P(0).deck.hand.length - h}`);
  check('Wisdom of Ages reads as one spell (return all, no maximum hand size, exile itself)', comp('Return all instant and sorcery cards from your graveyard to your hand. You have no maximum hand size for the rest of the game. Exile Wisdom of Ages.', 'Wisdom of Ages').supported);
}
{
  const txt = 'Exile all creature cards from target player\'s graveyard. You gain 3 life for each card exiled this way.';
  const r = comp(txt, 'Crypt Incursion'), t = base();
  const a = mk(t, 1, 'graveyard', SC('A', 'Creature — Bear', '', { p: 1, t: 1 })), b = mk(t, 1, 'graveyard', SC('B', 'Artifact Creature — Golem', '', { p: 1, t: 1 })), l = mk(t, 1, 'graveyard', SC('L', 'Land')), mine = mk(t, 0, 'graveyard', SC('Mine', 'Creature — Elf', '', { p: 1, t: 1 }));
  const life = t.P(0).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t.P(1).playerId });
  const ex = x => t.game.players.some(p => (p.deck.exile || []).some(y => y.instanceId === x.instanceId));
  check('both creature cards are exiled, the land and my own graveyard stay', ex(a) && ex(b) && !ex(l) && !ex(mine) && t.P(0).deck.graveyard.includes(mine), '');
  check('3 life per card exiled: +6', t.P(0).life === life + 6, `${life} -> ${t.P(0).life}`);
  check('Shadow of the Enemy (a second sentence we do not read) stays by hand', !auto('Shadow of the Enemy', 'Sorcery', "Exile all creature cards from target player's graveyard. You may cast spells from among those cards for as long as they remain exiled, and mana of any type can be spent to cast them."));
}

section('"deals damage equal to its power to that creature"; "can\'t be regenerated, exiled if it would die"');
{
  const t = base(), archers = bear(t, 0, 'Archers', 3, 3), flyer = bear(t, 1, 'Flyer', 2, 2);
  const r = comp('this creature deals damage equal to its power to that creature.');
  const b = triggerBindings(t.game, { sourceId: archers.instanceId, event: { type: 'attacks', sourceId: flyer.instanceId, controllerId: t.P(1).playerId, defenderId: t.P(0).playerId, targetId: null } });
  applyEffects(t.game, t.P(0).playerId, r.effects, { ...b });
  check('Palazzo Archers: its power (3) to the attacking creature, which dies; the Archers are unhurt', t.P(1).deck.graveyard.some(c => c.instanceId === flyer.instanceId) && !archers.damageMarked, `${flyer.damageMarked}`);
  const hunter = bear(t, 0, 'Hunter', 2, 2), foe = bear(t, 1, 'Foe', 5, 5), other = bear(t, 1, 'Other', 1, 1);
  const r2 = comp('Tap target creature. This creature deals damage equal to its power to that creature.');
  applyEffects(t.game, t.P(0).playerId, r2.effects, { sourceId: hunter.instanceId, [r2.requirements[0].bind]: foe.instanceId });
  check('Abyssal Hunter: taps the target and deals 2 to it (not to another creature)', foe.tapped && Number(foe.damageMarked || 0) === 2 && !other.damageMarked, `${foe.damageMarked}`);
}
{
  const txt = "Carbonize deals 3 damage to any target. If it's a creature, it can't be regenerated this turn, and if it would die this turn, exile it instead.";
  const r = comp(txt, 'Carbonize'), t = base(), v = bear(t, 1, 'Victim', 2, 2), big = bear(t, 1, 'Big', 5, 5), life = t.P(1).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: v.instanceId });
  check('a creature killed by Carbonize is exiled, not in the graveyard', t.P(1).deck.exile.some(c => c.instanceId === v.instanceId) && !t.P(1).deck.graveyard.some(c => c.instanceId === v.instanceId), '');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: big.instanceId });
  check('a creature that survives is not exiled', t.P(1).deck.battlefield.includes(big) && big.damageMarked === 3);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: t.P(1).playerId });
  check('a player takes 3 (nothing to exile)', t.P(1).life === life - 3, `${life} -> ${t.P(1).life}`);
  check('Disintegrate and Carbonize read as whole spells', comp("Disintegrate deals X damage to any target. If it's a creature, it can't be regenerated this turn, and if it would die this turn, exile it instead.", 'Disintegrate').supported && r.supported);
  check('a different rider stays by hand', !comp("Carbonize deals 3 damage to any target. If it's a creature, it can't be regenerated this turn, and if it would die this turn, return it to its owner's hand instead.", 'Carbonize').supported);
}

section('"Vehicles you control become artifact creatures until end of turn"');
{
  const t = base(), veh = mk(t, 0, 'battlefield', SC('Cart', 'Artifact — Vehicle', '', { p: 4, t: 3 })), rock = mk(t, 0, 'battlefield', SC('Rock', 'Artifact')), oveh = mk(t, 1, 'battlefield', SC('Their Cart', 'Artifact — Vehicle', '', { p: 2, t: 2 })), guy = bear(t, 0, 'Guy');
  const isCr = c => /\bCreature\b/.test(def(t, c)?.typeLine || '') || (c.temporaryEffects || []).some(e => e.kind === 'animate' && (e.addTypes || []).includes('Creature'));
  const r = run(t, 'Vehicles you control become artifact creatures until end of turn. Creatures you control get +2/+0 until end of turn.');
  check('compiles', r.supported, JSON.stringify(r.effects));
  check('my Vehicle becomes a creature; my other artifact and their Vehicle do not', isCr(veh) && !isCr(rock) && !isCr(oveh));
  check('the Vehicle keeps its printed 4/3 and, being a creature when the pump resolves, gets +2/+0 (Start Your Engines)', effectivePower(veh, def(t, veh), t.game) === 6 && effectiveToughness(veh, def(t, veh), t.game) === 3, `${effectivePower(veh, def(t, veh), t.game)}/${effectiveToughness(veh, def(t, veh), t.game)}`);
  check('Start Your Engines and The Thanos-Copter\'s trigger read', comp('Vehicles you control become artifact creatures until end of turn.').supported && !comp('Vehicles you control become 3/3 artifact creatures until end of turn.').supported);
}

done();
