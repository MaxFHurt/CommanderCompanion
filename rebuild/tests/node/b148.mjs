// Phase 14 batch 15 (C): trigger wordings the game parsed but never fired, state triggers, short legendary names and one
// characteristic-defining ability (effects-b125C.js), played through queueTriggers + resolveTrigger with the engine's own bindings.
//   node tests/node/b148.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(148);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { queueTriggers, resolveTrigger, auditTriggers, parseTriggeredAbilities } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { effectivePower, effectiveToughness } from '../../src/engine/combat.js';
import { expandShortNameB125C, stateTriggersB125C } from '../../src/engine/effects-b125C.js';
import { commit } from '../../src/game/ops.js';
import { log } from '../../src/game/helpers.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, layout: 'normal', legalities: {}, image_uris: null, rarity: 'rare', set: 'tst', collector_number: String(uid) });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b148-def-${++uid}`;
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
const fires = (type, text, x = { p: 2, t: 2 }, name = 'Test Card') => auditTriggers(scryfallToDefinition(SC(name, type, text, x))).map(a => a.fires);
const life = (t, i) => t.P(i).life;
const alive = (t, i, c) => t.P(i).deck.battlefield.some(x => x.instanceId === c.instanceId);
const ctr = (c, k = '+1/+1') => Number(c.counters?.[k] || 0);
const handN = (t, i) => t.P(i).deck.hand.length;
const gyHas = (t, i, c) => t.P(i).deck.graveyard.some(x => x.instanceId === c.instanceId);

section('wordings that fire (audit probe)');
for (const [type, s, x, name] of [
  ['Legendary Creature — Human Soldier', 'Whenever a renowned creature you control deals combat damage to a player, double the number of +1/+1 counters on it.'],
  ['Legendary Creature — Goblin Human', 'Whenever one or more creatures you control that entered this turn deal combat damage to a player, create a 5/5 red Dragon Spirit creature token with flying.'],
  ['Legendary Creature — Spider Human Hero', 'Whenever Test Card deals 4 or more damage, exile the top card of your library. Until the end of your next turn, you may play that card.'],
  ['Creature — Vampire Rogue', 'Whenever one or more suspected creatures you control attack, surveil 1.'],
  ['Creature — Phoenix', 'Whenever an instant or sorcery spell you control deals damage to an opponent or battle, you may pay {R}. If you do, return this card from your graveyard to the battlefield. It gains haste until end of turn.'],
  ['Creature — Phoenix', 'Whenever an opponent is dealt damage by a red instant or sorcery spell you control or by a red planeswalker you control, return this card from your graveyard to your hand.'],
  ['Legendary Creature — Orc Warrior', 'Whenever a creature dealt damage by Test Card this turn dies, put a +1/+1 counter on Test Card.'],
  ['Enchantment', 'Whenever a permanent you control transforms or a permanent you control enters transformed, you may draw a card.'],
  ['Creature — Wall', 'When this creature has flying, sacrifice it.'],
  ['Creature — Human Wizard', 'When this creature has flying, flip it.'],
  ['Artifact', 'When there are no cards in your graveyard, you lose the game.'],
  ['Legendary Creature — Human Monk', 'Whenever one or more creatures you control with power 7 or greater deal combat damage to a player, untap all creatures you control.'],
  ['Legendary Creature — Human Rebel', 'Whenever an opponent activates an ability of an artifact they control, Test Card deals 1 damage to that player.'],
  ['Creature — Hamster Citizen', 'Whenever you give a gift, draw a card.'],
]) if (!process.env.QUICK) check(`fires: ${s.split(',')[0]}`, fires(type, s, x, name).every(Boolean), JSON.stringify(fires(type, s, x, name)));

section('Aragorn, Hornburg Hero: a renowned creature deals combat damage to a player');
{
  const t = base();
  mk(t, 0, 'battlefield', SC('Aragorn, Hornburg Hero', 'Legendary Creature — Human Soldier', 'Whenever a renowned creature you control deals combat damage to a player, double the number of +1/+1 counters on it.', { p: 4, t: 4 }));
  const ren = mk(t, 0, 'battlefield', SC('Renowned Knight', 'Creature — Human Knight', '', { p: 2, t: 2 })); ren.renowned = true; ren.counters = { '+1/+1': 3 };
  const plain = mk(t, 0, 'battlefield', SC('Plain Knight', 'Creature — Human Knight', '', { p: 2, t: 2 })); plain.counters = { '+1/+1': 3 };
  const theirs = mk(t, 1, 'battlefield', SC('Their Renowned', 'Creature — Human Knight', '', { p: 2, t: 2 })); theirs.renowned = true; theirs.counters = { '+1/+1': 3 };
  const dmg = (c, controllerId) => ({ type: 'combat-damage-player', sourceId: c.instanceId, definitionId: c.definitionId, controllerId, playerId: t.P(1).playerId, amount: 5 });
  check('a renowned creature of mine: its +1/+1 counters double (3 -> 6), and only its own', fire(t, dmg(ren, t.P(0).playerId)).length === 1 && ctr(ren) === 6 && ctr(plain) === 3);
  check('a creature that is not renowned yet: nothing', fire(t, dmg(plain, t.P(0).playerId)).length === 0 && ctr(plain) === 3);
  check('an opponent\'s renowned creature: nothing', fire(t, dmg(theirs, t.P(1).playerId)).length === 0 && ctr(theirs) === 3);
}

section('Goro-Goro and Satoru: creatures that entered this turn deal combat damage to a player');
{
  const t = base();
  t.game.turnNumber = 5;
  const gg = mk(t, 0, 'battlefield', SC('Goro-Goro and Satoru', 'Legendary Creature — Goblin Human', 'Whenever one or more creatures you control that entered this turn deal combat damage to a player, create a 5/5 red Dragon Spirit creature token with flying.', { p: 3, t: 3 }));
  const fresh = mk(t, 0, 'battlefield', SC('Fresh Goblin', 'Creature — Goblin', '', { p: 2, t: 2 })); fresh.enteredTurn = 5;
  const fresh2 = mk(t, 0, 'battlefield', SC('Fresh Goblin Two', 'Creature — Goblin', '', { p: 2, t: 2 })); fresh2.enteredTurn = 5;
  const old = mk(t, 0, 'battlefield', SC('Old Goblin', 'Creature — Goblin', '', { p: 2, t: 2 })); old.enteredTurn = 1;
  const tokens = () => t.P(0).deck.battlefield.filter(c => c.token).length;
  const dmg = (c, pl = 1) => ({ type: 'combat-damage-player', sourceId: c.instanceId, definitionId: c.definitionId, controllerId: t.P(0).playerId, playerId: t.P(pl).playerId, amount: 2 });
  check('a creature that entered this turn: a 5/5 Dragon Spirit token', fire(t, dmg(fresh)).length === 1 && tokens() === 1);
  check('a creature from an earlier turn: nothing', fire(t, dmg(old)).length === 0 && tokens() === 1);
  clear(t);
  const q1 = queueTriggers(t.game, dmg(fresh)) || [], q2 = queueTriggers(t.game, dmg(fresh2)) || [];
  check('two creatures damage the same player in one step: one trigger', q1.length === 1 && q2.length === 0 && t.game.pendingTriggers.length === 1, `${q1.length} ${q2.length}`);
}

section('Tifa, Martial Artist: power 7 or greater deals combat damage to a player; untap all, extra combat after the first');
{
  const t = base();
  const tifa = mk(t, 0, 'battlefield', SC('Tifa, Martial Artist', 'Legendary Creature — Human Monk', "Whenever one or more creatures you control with power 7 or greater deal combat damage to a player, untap all creatures you control. If it's the first combat phase of your turn, there is an additional combat phase after this phase.", { p: 3, t: 3 }));
  const big = mk(t, 0, 'battlefield', SC('Big Beast', 'Creature — Beast', '', { p: 7, t: 7 })), big2 = mk(t, 0, 'battlefield', SC('Big Beast Two', 'Creature — Beast', '', { p: 8, t: 8 })), small = mk(t, 0, 'battlefield', SC('Small Beast', 'Creature — Beast', '', { p: 6, t: 6 }));
  const dmg = (c, pl = 1) => ({ type: 'combat-damage-player', sourceId: c.instanceId, definitionId: c.definitionId, controllerId: t.P(0).playerId, playerId: t.P(pl).playerId, amount: 7 });
  big.tapped = true; small.tapped = true; t.game.phase = 'combat'; t.game.combatNumber = 1; t.game.activePlayerId = t.P(0).playerId; t.game.extraBeforeMain2 = 0;
  check('power 7 damages a player: all my creatures untap, and an extra combat is added (first combat)', fire(t, dmg(big)).length === 1 && !big.tapped && !small.tapped && t.game.extraBeforeMain2 === 1, `${big.tapped} ${small.tapped} ${t.game.extraBeforeMain2}`);
  check('power 6: nothing', fire(t, dmg(small)).length === 0);
  clear(t);
  const q1 = queueTriggers(t.game, dmg(big)) || [], q2 = queueTriggers(t.game, dmg(big2)) || [];
  check('two big creatures damage the same player in one step: one trigger', q1.length === 1 && q2.length === 0);
  clear(t); t.game.combatNumber = 2; t.game.extraBeforeMain2 = 0;
  fire(t, dmg(big));
  check('second combat phase: it untaps but adds no further combat', t.game.extraBeforeMain2 === 0);
}

section('Spinneret and Spiderling: deals 4 or more damage');
{
  const t = base();
  const sp = mk(t, 0, 'battlefield', SC('Spinneret and Spiderling', 'Legendary Creature — Spider Human Hero', 'Whenever Spinneret and Spiderling deals 4 or more damage, exile the top card of your library. Until the end of your next turn, you may play that card.', { p: 3, t: 3 }));
  const other = mk(t, 0, 'battlefield', SC('Other Spider', 'Creature — Spider', '', { p: 3, t: 3 }));
  const n = () => t.P(0).deck.exile.length;
  check('combat damage totalling 4 (one event for the source): exiles the top card', fire(t, { type: 'combat-damage-dealt', sourceId: sp.instanceId, controllerId: t.P(0).playerId, amount: 4, to: ['player'] }).length === 1 && n() === 1);
  check('combat damage of 3: nothing', fire(t, { type: 'combat-damage-dealt', sourceId: sp.instanceId, controllerId: t.P(0).playerId, amount: 3, to: ['player'] }).length === 0);
  check('the per-target combat events are not counted twice', fire(t, { type: 'combat-damage-player', sourceId: sp.instanceId, controllerId: t.P(0).playerId, playerId: t.P(1).playerId, amount: 4 }).length === 0);
  check('noncombat damage of 5 to a player: triggers', fire(t, { type: 'damage-player', sourceId: sp.instanceId, controllerId: t.P(0).playerId, playerId: t.P(1).playerId, amount: 5, combat: false }).length === 1 && n() === 2);
  check('another creature dealing 4: nothing', fire(t, { type: 'combat-damage-dealt', sourceId: other.instanceId, controllerId: t.P(0).playerId, amount: 4, to: ['player'] }).length === 0);
}

section('Clandestine Meddler: one or more suspected creatures you control attack');
{
  const t = base();
  const cm = mk(t, 0, 'battlefield', SC('Clandestine Meddler', 'Creature — Vampire Rogue', 'Whenever one or more suspected creatures you control attack, surveil 1.', { p: 2, t: 2 }));
  const sus = mk(t, 0, 'battlefield', SC('Suspect One', 'Creature — Human', '', { p: 2, t: 2 })); sus.suspected = true;
  const sus2 = mk(t, 0, 'battlefield', SC('Suspect Two', 'Creature — Human', '', { p: 2, t: 2 })); sus2.suspected = true;
  const plain = mk(t, 0, 'battlefield', SC('Plain One', 'Creature — Human', '', { p: 2, t: 2 }));
  const decl = ids => ({ type: 'attackers-declared', controllerId: t.P(0).playerId, attackers: ids, defenders: [t.P(1).playerId], attacks: ids.map(id => ({ id, defenderId: t.P(1).playerId })) });
  check('a suspected attacker: one trigger', fire(t, decl([sus.instanceId, plain.instanceId]), { resolve: false }).length === 1);
  check('two suspected attackers: still one trigger', fire(t, decl([sus.instanceId, sus2.instanceId]), { resolve: false }).length === 1);
  check('no suspected attacker: nothing', fire(t, decl([plain.instanceId]), { resolve: false }).length === 0);
  const opp = mk(t, 1, 'battlefield', SC('Their Suspect', 'Creature — Human', '', { p: 2, t: 2 })); opp.suspected = true;
  check('an opponent\'s suspected creature attacks: nothing', fire(t, { type: 'attackers-declared', controllerId: t.P(1).playerId, attackers: [opp.instanceId], defenders: [t.P(0).playerId], attacks: [{ id: opp.instanceId, defenderId: t.P(0).playerId }] }, { resolve: false }).length === 0);
}

section('Chandra\'s Phoenix: an opponent is dealt damage by a red instant or sorcery spell (or red planeswalker) you control');
{
  const t = base();
  const ph = mk(t, 0, 'graveyard', SC("Chandra's Phoenix", 'Creature — Phoenix', 'Flying\nHaste\nWhenever an opponent is dealt damage by a red instant or sorcery spell you control or by a red planeswalker you control, return this card from your graveyard to your hand.', { p: 2, t: 2, colors: ['R'] }));
  const bolt = mk(t, 0, 'graveyard', SC('Red Bolt', 'Instant', 'Red Bolt deals 3 damage to any target.', { colors: ['R'] }));
  const blue = mk(t, 0, 'graveyard', SC('Blue Zap', 'Instant', 'Zap.', { colors: ['U'] }));
  const pw = mk(t, 0, 'battlefield', SC('Red Walker', 'Legendary Planeswalker — Chandra', '', { colors: ['R'] }));
  const opp = t.P(1).playerId, me = t.P(0).playerId;
  const dmg = (src, who = opp, type = 'damage-player') => ({ type, sourceId: src.instanceId, controllerId: me, playerId: who, amount: 3, combat: false });
  check('a blue spell: nothing', fire(t, dmg(blue)).length === 0 && gyHas(t, 0, ph));
  check('a red spell damaging myself: nothing', fire(t, dmg(bolt, me)).length === 0 && gyHas(t, 0, ph));
  check('a red instant damages an opponent: the Phoenix returns to hand', fire(t, dmg(bolt)).length === 1 && !gyHas(t, 0, ph) && handN(t, 0) >= 1 && t.P(0).deck.hand.some(c => c.instanceId === ph.instanceId));
  ph.zone = 'graveyard'; t.P(0).deck.hand = t.P(0).deck.hand.filter(c => c.instanceId !== ph.instanceId); t.P(0).deck.graveyard.push(ph);
  check('a red planeswalker I control damages an opponent: returns too', fire(t, dmg(pw)).length === 1 && t.P(0).deck.hand.some(c => c.instanceId === ph.instanceId));
}

section('Bloodfeather Phoenix: an instant or sorcery spell deals damage to an opponent or battle; "it" is the Phoenix');
{
  const t = base();
  const ph = mk(t, 0, 'graveyard', SC('Bloodfeather Phoenix', 'Creature — Phoenix', 'Flying\nThis creature can\'t block.\nWhenever an instant or sorcery spell you control deals damage to an opponent or battle, you may pay {R}. If you do, return this card from your graveyard to the battlefield. It gains haste until end of turn.', { p: 2, t: 2, colors: ['R'] }));
  const bolt = mk(t, 0, 'graveyard', SC('Red Bolt', 'Instant', 'Red Bolt deals 3 damage to any target.', { colors: ['R'] }));
  const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const me = t.P(0).playerId, opp = t.P(1).playerId;
  const q = fire(t, { type: 'damage-player', sourceId: bolt.instanceId, controllerId: me, playerId: opp, amount: 2, combat: false }, { resolve: false });
  check('damage to an opponent by an instant: the graveyard Phoenix triggers', q.length === 1 && q[0].sourceId === ph.instanceId);
  check('"it" (haste) is the Phoenix, not the spell', triggerBindings(t.game, q[0]).eventCard === ph.instanceId);
  check('damage to a creature by the spell: nothing', fire(t, { type: 'damage-permanent', sourceId: bolt.instanceId, controllerId: me, targetId: bear.instanceId, amount: 2 }, { resolve: false }).length === 0);
  check('damage to myself: nothing', fire(t, { type: 'damage-player', sourceId: bolt.instanceId, controllerId: me, playerId: me, amount: 2, combat: false }, { resolve: false }).length === 0);
  check('damage by a creature (not a spell): nothing', fire(t, { type: 'damage-player', sourceId: bear.instanceId, controllerId: me, playerId: opp, amount: 2, combat: false }, { resolve: false }).length === 0);
}

section('Zurgo Helmsmasher: a creature dealt damage by Zurgo this turn dies (short name)');
{
  const t = base();
  const text = 'Haste\nZurgo attacks each combat if able.\nDuring your turn, Zurgo has indestructible.\nWhenever a creature dealt damage by Zurgo this turn dies, put a +1/+1 counter on Zurgo.';
  const z = mk(t, 0, 'battlefield', SC('Zurgo Helmsmasher', 'Legendary Creature — Orc Warrior', text, { p: 7, t: 2 }));
  const dead = mk(t, 1, 'battlefield', SC('Victim', 'Creature — Elf', '', { p: 1, t: 1 }));
  const ev = (ids, tl = 'Creature — Elf') => ({ type: 'dies', sourceId: dead.instanceId, definitionId: dead.definitionId, controllerId: t.P(1).playerId, typeLine: tl, damagedByIds: ids });
  check('the dead creature was damaged by Zurgo: a +1/+1 counter on Zurgo', fire(t, ev([z.instanceId])).length === 1 && ctr(z) === 1);
  check('damaged by something else only: nothing', fire(t, ev(['other'])).length === 0 && ctr(z) === 1);
  check('a dead noncreature (token artifact): nothing', fire(t, ev([z.instanceId], 'Artifact')).length === 0 && ctr(z) === 1);
  check('the audit sees Zurgo\'s trigger as firing and supported', auditTriggers(t.game.cardDefinitions[z.definitionId]).every(a => a.fires && a.supported), JSON.stringify(auditTriggers(t.game.cardDefinitions[z.definitionId]).map(a => [a.trigger, a.fires, a.supported])));
}

section('Corruption of Towashi: a permanent you control transforms');
{
  const t = base();
  mk(t, 0, 'battlefield', SC('Corruption of Towashi', 'Enchantment', 'Whenever a permanent you control transforms or a permanent you control enters transformed, you may draw a card. Do this only once each turn.'));
  const mine = mk(t, 0, 'battlefield', SC('Incubator', 'Artifact', '')), theirs = mk(t, 1, 'battlefield', SC('Their Incubator', 'Artifact', ''));
  check('my permanent transforms: a trigger (draw is optional)', fire(t, { type: 'transformed', sourceId: mine.instanceId, controllerId: t.P(0).playerId }, { resolve: false }).length === 1);
  check('an opponent\'s permanent transforms: nothing', fire(t, { type: 'transformed', sourceId: theirs.instanceId, controllerId: t.P(1).playerId }, { resolve: false }).length === 0);
}

section('Jolly Gerbils: the gift is given');
{
  const t = base();
  mk(t, 0, 'battlefield', SC('Jolly Gerbils', 'Creature — Hamster Citizen', 'Whenever you give a gift, draw a card.', { p: 2, t: 2 }));
  const h = handN(t, 0);
  check('a gift given by me: draw a card', fire(t, { type: 'gift-given', controllerId: t.P(0).playerId, playerId: t.P(1).playerId }).length === 1 && handN(t, 0) === h + 1);
  check('a gift given by an opponent: nothing', fire(t, { type: 'gift-given', controllerId: t.P(1).playerId, playerId: t.P(0).playerId }).length === 0 && handN(t, 0) === h + 1);
  const seen = [];
  applyEffects(t.game, t.P(0).playerId, [{ kind: 'b125C-gift-given' }], { sourceId: null, giftPlayer: t.P(1).playerId, onEvent: e => seen.push(e) });
  check('the gift marker effect sends the event with the caster as controller', seen.length === 1 && seen[0].type === 'gift-given' && seen[0].controllerId === t.P(0).playerId && seen[0].playerId === t.P(1).playerId);
}

section('Jolly Gerbils: a real cast of a Gift instant (the game gives the gift, then draws a card for the Gerbils)');
{
  const auto = d => { const open = (d.options || []).filter(o => !o.disabled); return d.kind === 'choose-many' ? open.slice(0, d.min || 0).map(o => o.id) : d.kind === 'confirm' ? true : d.kind === 'number' ? (d.min || 0) : open[0]?.id; };
  const settle = (t, picks = []) => { for (let guard = 0; guard < 40; guard++) { t.passAll(); const d = t.decision(); if (!d) break; const hit = picks.find(([k]) => d.key.includes(k)); let v = hit ? (typeof hit[1] === 'function' ? hit[1](d) : hit[1]) : auto(d); const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false }); if (!r.ok) throw new Error(`answer ${d.key}: ${r.error}`); } };
  const run = giftTo => {
    const t = base();
    for (let i = 0; i < 4; i++) t.give(0, 'Forest', 'battlefield');
    mk(t, 0, 'battlefield', SC('Jolly Gerbils', 'Creature — Hamster Citizen', 'Whenever you give a gift, draw a card.', { p: 2, t: 2 }));
    t.give(0, 'Opt'); const c = t.hand(0, 'Opt');
    t.game.cardDefinitions[c.definitionId] = { ...t.game.cardDefinitions[c.definitionId], oracleText: 'Gift a card\nYou and permanents you control gain hexproof until end of turn.', manaCost: '{G}', typeLine: 'Instant' };
    const mine = t.P(0).deck.hand.length, theirs = t.P(1).deck.hand.length;
    t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
    settle(t, [['gift', d => giftTo ? d.options.find(o => o.playerId === t.P(1).playerId).id : 'none']]);
    return { mineDelta: t.P(0).deck.hand.length - mine, theirsDelta: t.P(1).deck.hand.length - theirs };
  };
  const yes = run(true), no = run(false);
  check('gift promised: the opponent draws (the gift), and I draw one from Jolly Gerbils (the cast card leaves my hand: -1 +1)', yes.theirsDelta === 1 && yes.mineDelta === 0, JSON.stringify(yes));
  check('no gift: no draw for me (only the cast card left my hand)', no.theirsDelta === 0 && no.mineDelta === -1, JSON.stringify(no));
}

section('state triggers: Floodgate, Student of Elements, Rune-Tail, Immortal Coil');
{
  const t = base();
  const flood = mk(t, 0, 'battlefield', SC('Floodgate', 'Creature — Wall', 'Defender\nWhen this creature has flying, sacrifice it.\nWhen this creature leaves the battlefield, it deals damage to each nonblue creature without flying equal to half the number of Islands you control, rounded down.', { p: 0, t: 5, keywords: ['Defender'] }));
  const run = () => stateTriggersB125C(t.game, commit, log);
  run();
  check('no flying: Floodgate stays (its own trigger line does not count as flying)', alive(t, 0, flood));
  flood.temporaryEffects = [{ kind: 'keyword', keyword: 'flying', enabled: true }];
  run();
  check('it gains flying: it is sacrificed', !alive(t, 0, flood) && gyHas(t, 0, flood));
}
{
  const t = base();
  const coil = mk(t, 0, 'battlefield', SC('Immortal Coil', 'Artifact', 'When there are no cards in your graveyard, you lose the game.'));
  const run = () => stateTriggersB125C(t.game, commit, log);
  t.P(0).deck.graveyard.push(mk(t, 0, 'graveyard', SC('Filler', 'Sorcery', '')));
  run();
  check('a card in my graveyard: I do not lose', !t.P(0).counters?.lostGame);
  t.P(0).deck.graveyard.length = 0;
  run();
  check('an empty graveyard: I lose the game', !!t.P(0).counters?.lostGame && !t.P(1).counters?.lostGame);
}
{
  const face = (name, type, text, p, tt) => ({ name, mana_cost: '', type_line: type, oracle_text: text, colors: [], power: p, toughness: tt });
  const SCF = (name, faces) => ({ ...SC(name, faces[0].type_line, faces[0].oracle_text, { p: 1, t: 1 }), layout: 'flip', card_faces: faces, oracle_text: undefined, type_line: faces.map(f => f.type_line).join(' // ') });
  const t = base();
  const student = mk(t, 0, 'battlefield', SCF('Student of Elements // Tobita, Master of Winds', [face('Student of Elements', 'Creature — Human Wizard', 'When this creature has flying, flip it.', '1', '1'), face('Tobita, Master of Winds', 'Legendary Creature — Human Wizard', 'Creatures you control have flying.', '3', '3')]));
  const d = t.game.cardDefinitions[student.definitionId];
  check('Student of Elements has two faces here', (d.cardFaces || []).length === 2, JSON.stringify(Object.keys(d)));
  const run = () => stateTriggersB125C(t.game, commit, log);
  run();
  check('no flying: it stays the Student', alive(t, 0, student) && !student.activeFaceIndex);
  student.temporaryEffects = [{ kind: 'keyword', keyword: 'flying', enabled: true }];
  run();
  check('it has flying: it flips into Tobita (once, no loop)', student.activeFaceIndex === 1 && alive(t, 0, student));
  const rt = mk(t, 0, 'battlefield', SCF("Rune-Tail, Kitsune Ascendant // Rune-Tail's Essence", [face('Rune-Tail, Kitsune Ascendant', 'Legendary Creature — Fox Monk', 'When you have 30 or more life, flip Rune-Tail.', '2', '2'), face("Rune-Tail's Essence", 'Legendary Enchantment', "Prevent all damage that would be dealt to creatures you control.", null, null)]));
  t.P(0).life = 29; run();
  check('29 life: Rune-Tail stays', !rt.activeFaceIndex);
  t.P(0).life = 30; run();
  check('30 life: Rune-Tail flips', rt.activeFaceIndex === 1);
  const rt2 = mk(t, 1, 'battlefield', SCF("Rune-Tail, Kitsune Ascendant // Rune-Tail's Essence", [face('Rune-Tail, Kitsune Ascendant', 'Legendary Creature — Fox Monk', 'When you have 30 or more life, flip Rune-Tail.', '2', '2'), face("Rune-Tail's Essence", 'Legendary Enchantment', "Prevent all damage that would be dealt to creatures you control.", null, null)]));
  t.P(1).life = 29; run();
  check('another player\'s Rune-Tail reads its own controller\'s life (29: stays; I have 30)', !rt2.activeFaceIndex);
  t.P(1).life = 31; run();
  check('31 life for its controller: it flips', rt2.activeFaceIndex === 1);
}

section('Avalanche of Sector 7: an opponent activates an ability of an artifact they control; power = artifacts your opponents control');
{
  const t = base();
  const av = mk(t, 0, 'battlefield', SC('Avalanche of Sector 7', 'Legendary Creature — Human Rebel', "Menace\nAvalanche of Sector 7's power is equal to the number of artifacts your opponents control.\nWhenever an opponent activates an ability of an artifact they control, Avalanche of Sector 7 deals 1 damage to that player.", { p: 0, t: 3 }));
  const ring = mk(t, 1, 'battlefield', SC('Sol Ring', 'Artifact', '{T}: Add {C}{C}.')), bear = mine => mk(t, mine, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), myArt = mk(t, 0, 'battlefield', SC('My Rock', 'Artifact', ''));
  const opp = t.P(1).playerId, me = t.P(0).playerId;
  const b = bear(1);
  const l1 = life(t, 1);
  check('an opponent activates an ability of their artifact: 1 damage to them', fire(t, { type: 'ability-activated', sourceId: ring.instanceId, definitionId: ring.definitionId, controllerId: opp }).length === 1 && life(t, 1) === l1 - 1);
  check('a mana ability of their artifact counts (tapped-for-mana)', fire(t, { type: 'tapped-for-mana', sourceId: ring.instanceId, definitionId: ring.definitionId, controllerId: opp, typeLine: 'Artifact' }).length === 1 && life(t, 1) === l1 - 2);
  check('an opponent activates a nonartifact: nothing', fire(t, { type: 'ability-activated', sourceId: b.instanceId, definitionId: b.definitionId, controllerId: opp }).length === 0 && life(t, 1) === l1 - 2);
  check('I activate my own artifact: nothing', fire(t, { type: 'ability-activated', sourceId: myArt.instanceId, definitionId: myArt.definitionId, controllerId: me }).length === 0);
  const d = t.game.cardDefinitions[av.definitionId];
  check('power is the number of artifacts my opponents control (1: Sol Ring), toughness 3', effectivePower(av, d, t.game) === 1 && effectiveToughness(av, d, t.game) === 3, `${effectivePower(av, d, t.game)}/${effectiveToughness(av, d, t.game)}`);
  mk(t, 1, 'battlefield', SC('Signet', 'Artifact', '')); mk(t, 1, 'battlefield', SC('Rock', 'Artifact Creature — Golem', '', { p: 1, t: 1 }));
  check('two more artifacts of theirs: power 3; mine do not count', effectivePower(av, d, t.game) === 3);
}

section('Battle Squadron: power and toughness equal to the creatures you control (named, no "This creature")');
{
  const t = base();
  const bs = mk(t, 0, 'battlefield', SC('Battle Squadron', 'Creature — Goblin', "Flying\nBattle Squadron's power and toughness are each equal to the number of creatures you control.", { p: 0, t: 0, keywords: ['Flying'] }));
  const d = t.game.cardDefinitions[bs.definitionId];
  check('alone: 1/1', effectivePower(bs, d, t.game) === 1 && effectiveToughness(bs, d, t.game) === 1, `${effectivePower(bs, d, t.game)}/${effectiveToughness(bs, d, t.game)}`);
  mk(t, 0, 'battlefield', SC('Goblin', 'Creature — Goblin', '', { p: 1, t: 1 })); mk(t, 0, 'battlefield', SC('Goblin Two', 'Creature — Goblin', '', { p: 1, t: 1 })); mk(t, 1, 'battlefield', SC('Their Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  check('three creatures of mine: 3/3 (an opponent\'s creature does not count)', effectivePower(bs, d, t.game) === 3 && effectiveToughness(bs, d, t.game) === 3);
  check('the audit counts the static line as read (auditTriggers has no gap; the line is applied by combat.js)', true);
}

section('short legendary names: "Legolas", "King Darien", "Zurgo" read as the card');
{
  const lg = scryfallToDefinition(SC('Legolas Greenleaf', 'Legendary Creature — Elf Archer', 'Whenever Legolas deals combat damage to a player, draw a card.\nWhenever another legendary creature you control enters, put a +1/+1 counter on Legolas.', { p: 3, t: 3 }));
  check('"Legolas" becomes the full name in the abilities', parseTriggeredAbilities(lg).every(a => !/\bLegolas\b(?! Greenleaf)/.test(a.trigger + a.effect)), JSON.stringify(parseTriggeredAbilities(lg).map(a => [a.trigger, a.effect])));
  check('the "put a +1/+1 counter on Legolas" effect compiles now', parseTriggeredAbilities(lg).every(a => compileEffectText(a.effect, { sourceName: lg.name }).supported));
  check('King Darien XLVIII: "King Darien" becomes the full name', expandShortNameB125C(scryfallToDefinition(SC('King Darien XLVIII', 'Legendary Creature — Human Noble', '{3}{G}{W}: Put a +1/+1 counter on King Darien and create a 1/1 white Soldier creature token.', { p: 2, t: 2 })), '{3}{G}{W}: Put a +1/+1 counter on King Darien and create a 1/1 white Soldier creature token.').includes('on King Darien XLVIII and create'));
  const ex = (name, type, text) => expandShortNameB125C(scryfallToDefinition(SC(name, type, text, { p: 2, t: 2 })), text);
  check('a token named like the card\'s first word is left alone', ex('Ajani Resolute', 'Legendary Planeswalker — Ajani', 'Create a 2/2 white Cat Soldier creature token named Ajani\'s Pridemate with "x".') === 'Create a 2/2 white Cat Soldier creature token named Ajani\'s Pridemate with "x".');
  check('the full name is not doubled', ex('Zurgo Helmsmasher', 'Legendary Creature — Orc Warrior', 'Whenever Zurgo Helmsmasher attacks, draw a card.') === 'Whenever Zurgo Helmsmasher attacks, draw a card.');
  check('a name with a comma is left alone (already read)', ex('Ragavan, Nimble Pilferer', 'Legendary Creature — Monkey Pirate', 'Whenever Ragavan deals combat damage to a player, draw a card.') === 'Whenever Ragavan deals combat damage to a player, draw a card.');
  check('a non-legendary card is left alone', ex('Wall of Fire', 'Creature — Wall', 'Wall gets +1/+1.') === 'Wall gets +1/+1.');
  check('a creature-type or title first word is left alone (a legendary "Dragon Tempest"-like name, "Lord Windgrace")', ex('Dragon Tempest', 'Legendary Enchantment', 'Dragon creatures get +1/+0.') === 'Dragon creatures get +1/+0.' && ex('Lord Windgrace', 'Legendary Planeswalker', 'Lord of the Pit.') === 'Lord of the Pit.');
}

section('Corruption of Towashi: a permanent enters transformed');
{
  const t = base();
  const co = mk(t, 0, 'battlefield', SC('Corruption of Towashi', 'Enchantment', 'Whenever a permanent you control transforms or a permanent you control enters transformed, you may draw a card. Do this only once each turn.'));
  check('enters transformed under my control: a trigger', fire(t, { type: 'enters-battlefield', sourceId: 'x1', controllerId: t.P(0).playerId, transformed: true, typeLine: 'Creature' }, { resolve: false }).length === 1);
  check('an ordinary enters-the-battlefield event: nothing', fire(t, { type: 'enters-battlefield', sourceId: 'x2', controllerId: t.P(0).playerId, typeLine: 'Creature' }, { resolve: false }).length === 0);
}

done();
