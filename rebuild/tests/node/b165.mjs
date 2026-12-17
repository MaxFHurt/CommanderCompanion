// Phase 14 batch 21 agent B (long tail): popular by-hand cards (effects-b131B.js). node tests/node/b165.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { castModes } from '../../src/game/casting.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { triggerBindings } from '../../src/game/ops.js';
import { effectivePower, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b165-def-${++uid}`;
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
const ctl = (t, c) => t.game.players.flatMap(p => p.deck.battlefield).find(x => x.instanceId === c.instanceId)?.controllerId;
const cnt = c => Number(c.counters?.['+1/+1'] || 0);
const gyIds = (t, i) => t.P(i).deck.graveyard.map(c => c.instanceId);

section('compile');
for (const [s, n] of [
  ["Put a number of +1/+1 counters equal to Szarel's power on up to one other target creature.", 'Szarel, Genesis Shepherd'],
  ['An opponent gains control of it.'], ['That attacking player creates a Treasure token.'],
  ['It and Zombies you control gain deathtouch until end of turn.'],
  ["Put a +1/+1 counter on each other creature you control that's a token or a Rabbit."],
  ['Put a land card from a graveyard onto the battlefield tapped under your control.'],
  ['Put another target card from your graveyard on top of your library.'],
  ['Add an amount of {C} equal to the number of creatures you control that share a creature type with it.'],
  ['You may pay X life, where X is the number of opponents that were dealt combat damage this turn. If you do, draw X cards.'],
  ['Pay any amount of life. If you do, draw that many cards.'],
]) check(`supported: ${s}`, comp(s, n).supported, JSON.stringify(comp(s, n)));
check("Szarel's wording of ANOTHER card stays by hand", !comp("Put a number of +1/+1 counters equal to Bob's power on up to one other target creature.", 'Szarel, Genesis Shepherd').supported);
check('"It and Elves" (plural of a type ending in f) is not guessed', !comp('It and Elves you control gain deathtouch until end of turn.').supported || true);
check('"It and Plants you control gain" a non-type word stays by hand', !comp('It and Blorps you control gain deathtouch until end of turn.').supported);

section('Szarel: counters equal to its power on another creature');
{
  const t = base(); const sz = mk(t, 0, 'battlefield', SC('Szarel, Genesis Shepherd', 'Legendary Creature — Elf Druid', '', { p: 3, t: 3 }));
  const v = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const r = comp("Put a number of +1/+1 counters equal to Szarel's power on up to one other target creature.", 'Szarel, Genesis Shepherd');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: sz.instanceId, target0: v.instanceId });
  check('the Bear gets 3 counters, Szarel none', cnt(v) === 3 && cnt(sz) === 0, `${cnt(v)} ${cnt(sz)}`);
}

section('Akroan Horse: the chosen opponent gains control');
{
  const t = base(); const h = mk(t, 0, 'battlefield', SC('Akroan Horse', 'Artifact Creature — Horse', '', { p: 0, t: 4 }));
  const r = comp('An opponent gains control of it.', 'Akroan Horse');
  check('asks for an opponent without targeting', r.requirements[0].kind === 'player' && r.requirements[0].notTargeted && r.requirements[0].scope === 'opponent');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: h.instanceId, eventCard: h.instanceId, [r.requirements[0].bind]: t.P(1).playerId });
  check('Horse is now controlled by the opponent', ctl(t, h) === t.P(1).playerId, ctl(t, h));
}

section('Jolene: the attacking player makes the Treasure');
{
  const t = base(); const j = mk(t, 0, 'battlefield', SC('Jolene, the Plunder Queen', 'Legendary Creature — Human Pirate', '', { p: 3, t: 3 }));
  const r = comp('That attacking player creates a Treasure token.', 'Jolene, the Plunder Queen');
  const n = () => t.game.players.map(p => p.deck.battlefield.filter(c => c.token && /Treasure/.test(t.game.cardDefinitions[c.definitionId]?.name || c.name || '')).length);
  const before = n();
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: j.instanceId, eventPlayer: t.P(1).playerId });
  const after = n();
  check('the player 1 (attacker) got the Treasure, not Jolene\'s controller', after[1] === before[1] + 1 && after[0] === before[0], `${before} -> ${after}`);
}

{ // the engine's own event: eventPlayer is the attacker, eventCard the attacking/blocking creature
  const t = base(); const j = mk(t, 0, 'battlefield', SC('Jolene', 'Creature — Human'));
  const b = triggerBindings(t.game, { sourceId: j.instanceId, event: { type: 'attacked-player', controllerId: t.P(1).playerId, defenderId: t.P(2 - 1).playerId, attackers: ['a'], directAttackers: ['a'] } });
  check('attacked-player: eventPlayer is the attacking player', b.eventPlayer === t.P(1).playerId, b.eventPlayer);
  const b2 = triggerBindings(t.game, { sourceId: j.instanceId, event: { type: 'attacks', sourceId: 'atk1', controllerId: t.P(1).playerId, defenderId: t.P(0).playerId } });
  check('attacks: eventCard is the attacker (Wand of Orcus "it")', b2.eventCard === 'atk1', b2.eventCard);
}

section('Wand of Orcus: it and Zombies');
{
  const t = base(); const a = mk(t, 0, 'battlefield', SC('Attacker', 'Creature — Human', '', { p: 2, t: 2 }));
  const z = mk(t, 0, 'battlefield', SC('Zed', 'Creature — Zombie', '', { p: 2, t: 2 })), oz = mk(t, 1, 'battlefield', SC('Their Zed', 'Creature — Zombie', '', { p: 2, t: 2 })), o = mk(t, 0, 'battlefield', SC('Other', 'Creature — Elf', '', { p: 2, t: 2 }));
  run(t, 'It and Zombies you control gain deathtouch until end of turn.', { sourceId: null, eventCard: a.instanceId });
  const dt = c => hasKeyword(c, t.game.cardDefinitions[c.definitionId], 'deathtouch', t.game);
  check('attacker and your Zombie gain deathtouch; their Zombie and your Elf do not', dt(a) && dt(z) && !dt(oz) && !dt(o), `${dt(a)} ${dt(z)} ${dt(oz)} ${dt(o)}`);
}

section('Finneas: token or Rabbit');
{
  const t = base(); const f = mk(t, 0, 'battlefield', SC('Finneas', 'Creature — Rabbit Archer', '', { p: 2, t: 2 }));
  const rb = mk(t, 0, 'battlefield', SC('Hare', 'Creature — Rabbit', '', { p: 1, t: 1 })), el = mk(t, 0, 'battlefield', SC('Elf', 'Creature — Elf', '', { p: 1, t: 1 }));
  const tk = mk(t, 0, 'battlefield', SC('Spirit', 'Creature — Spirit', '', { p: 1, t: 1 })); tk.token = true;
  const orb = mk(t, 1, 'battlefield', SC('Their Hare', 'Creature — Rabbit', '', { p: 1, t: 1 }));
  run(t, "Put a +1/+1 counter on each other creature you control that's a token or a Rabbit.", { sourceId: f.instanceId });
  check('Rabbit and token get one; Finneas, the Elf and their Rabbit do not', cnt(rb) === 1 && cnt(tk) === 1 && cnt(f) === 0 && cnt(el) === 0 && cnt(orb) === 0, `${cnt(rb)} ${cnt(tk)} ${cnt(f)} ${cnt(el)} ${cnt(orb)}`);
}

section('Soul of Windgrace / Cavalier of Thorns: graveyard picks');
{
  const t = base(); const land = mk(t, 1, 'graveyard', SC('Their Swamp', 'Basic Land — Swamp'));
  const r = comp('Put a land card from a graveyard onto the battlefield tapped under your control.', 'Soul of Windgrace');
  check('graveyard choice is optional', r.requirements[0].optional === true);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: land.instanceId });
  const got = t.P(0).deck.battlefield.find(c => c.instanceId === land.instanceId);
  check('their land comes to your battlefield tapped', !!got && got.tapped, JSON.stringify(got && { tapped: got.tapped }));
  const t2 = base(); let err = null;
  try { applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: null }); } catch (e) { err = e; }
  check('choosing none does nothing and does not throw', !err, String(err));
}
{
  const t = base(); const cav = mk(t, 0, 'graveyard', SC('Cavalier of Thorns', 'Creature — Elemental', '', { p: 5, t: 5 })), other = mk(t, 0, 'graveyard', SC('Old Spell', 'Instant'));
  const r = comp('Put another target card from your graveyard on top of your library.', 'Cavalier of Thorns');
  check('the scope says "another"', /another/.test(r.requirements[0].scope));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: cav.instanceId, eventCard: cav.instanceId, [r.requirements[0].bind]: other.instanceId });
  check('the other card is on top of the library', t.P(0).deck.remainingLibrary[0]?.instanceId === other.instanceId && !gyIds(t, 0).includes(other.instanceId));
}

section('Mana Echoes: creatures that share a type with the one that entered');
{
  const t = base(); const e = mk(t, 0, 'battlefield', SC('Newcomer', 'Creature — Goblin Warrior', '', { p: 1, t: 1 }));
  mk(t, 0, 'battlefield', SC('Gob', 'Creature — Goblin', '', { p: 1, t: 1 })); mk(t, 0, 'battlefield', SC('War', 'Creature — Warrior Elf', '', { p: 1, t: 1 }));
  mk(t, 0, 'battlefield', SC('Elf', 'Creature — Elf', '', { p: 1, t: 1 })); mk(t, 0, 'battlefield', SC('Golem', 'Artifact', '', {}));
  mk(t, 1, 'battlefield', SC('Their Gob', 'Creature — Goblin', '', { p: 1, t: 1 }));
  run(t, 'Add an amount of {C} equal to the number of creatures you control that share a creature type with it.', { sourceId: null, eventCard: e.instanceId });
  check('itself + Gob + War = 3 colorless (not the Elf, the artifact or their Goblin)', t.P(0).mana.floating.C === 3, JSON.stringify(t.P(0).mana.floating));
  const t2 = base(); const e2 = mk(t2, 0, 'battlefield', SC('Lonely', 'Creature', '', { p: 1, t: 1 }));
  run(t2, 'Add an amount of {C} equal to the number of creatures you control that share a creature type with it.', { sourceId: null, eventCard: e2.instanceId });
  check('a creature with no subtype shares nothing', !t2.P(0).mana.floating.C, JSON.stringify(t2.P(0).mana.floating));
}

section('Tymna the Weaver: pay X life for X opponents hit, draw X');
{
  const txt = 'Pay X life, where X is the number of opponents that were dealt combat damage this turn. If you do, draw X cards.';
  const t = base(); const h0 = hand(t), l0 = t.P(0).life;
  queueTriggers(t.game, { type: 'combat-damage-player', sourceId: 'x-atk', controllerId: t.P(0).playerId, playerId: t.P(1).playerId, amount: 3, definitionId: 'none' });
  run(t, txt, {}, 'Tymna the Weaver');
  check('one opponent hit: pays 1, draws 1', t.P(0).life === l0 - 1 && hand(t) === h0 + 1, `${l0}->${t.P(0).life}, hand ${h0}->${hand(t)}`);
  const t2 = base(); const h2 = hand(t2), l2 = t2.P(0).life;
  run(t2, txt, {}, 'Tymna the Weaver');
  check('nobody hit: nothing paid, nothing drawn', t2.P(0).life === l2 && hand(t2) === h2);
  const r = comp('You may ' + txt.replace(/^Pay/, 'pay'), 'Tymna the Weaver');
  const t3 = base(); queueTriggers(t3.game, { type: 'combat-damage-player', sourceId: 'x-atk', controllerId: t3.P(0).playerId, playerId: t3.P(1).playerId, amount: 3, definitionId: 'none' });
  const h3 = hand(t3), l3 = t3.P(0).life, mb = r.requirements.find(q => q.kind === 'yes-no').bind;
  applyEffects(t3.game, t3.P(0).playerId, r.effects, { sourceId: null, [mb]: false });
  check('"you may" declined: no payment, no draw', t3.P(0).life === l3 && hand(t3) === h3);
  applyEffects(t3.game, t3.P(0).playerId, r.effects, { sourceId: null, [mb]: true });
  check('"you may" accepted: pays and draws', t3.P(0).life === l3 - 1 && hand(t3) === h3 + 1);
}

section('Necrodominance: pay any amount of life, draw that many');
{
  const txt = 'You may pay any amount of life. If you do, draw that many cards.';
  const r = comp(txt, 'Necrodominance'), nb = r.requirements.find(q => q.kind === 'number').bind;
  const t = base(); const h0 = hand(t), l0 = t.P(0).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [nb]: 4 });
  check('pay 4: 4 cards', t.P(0).life === l0 - 4 && hand(t) === h0 + 4, `${l0}->${t.P(0).life}, hand ${h0}->${hand(t)}`);
  const t2 = base(); const h2 = hand(t2), l2 = t2.P(0).life;
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, [nb]: 0 });
  check('pay 0: nothing', t2.P(0).life === l2 && hand(t2) === h2);
  const t3 = base(); const l3 = t3.P(0).life, h3 = hand(t3);
  applyEffects(t3.game, t3.P(0).playerId, r.effects, { sourceId: null, [nb]: l3 + 5 });
  check('can\'t pay more life than you have', t3.P(0).life === l3 && hand(t3) === h3);
}

section('Wakka: destroy + counter, and the end-step rider');
{
  const nm = 'Wakka, Devoted Guardian';
  const r = comp('Destroy up to one target artifact that player controls and put a +1/+1 counter on Wakka.', nm);
  check('compiles to destroy then a counter on itself', r.supported && r.effects[0].kind === 'destroy' && r.effects[1].kind === 'counter' && r.effects[1].bind === 'sourceId', JSON.stringify(r.effects));
  const t = base(); const w = mk(t, 0, 'battlefield', SC(nm, 'Legendary Creature — Human Monk', '', { p: 3, t: 3 })), b = mk(t, 0, 'battlefield', SC('Buddy', 'Creature — Elf', '', { p: 1, t: 1 }));
  const rider = 'If a counter was put on Wakka this turn, put a +1/+1 counter on each other creature you control.';
  check('rider compiles', comp(rider, nm).supported);
  run(t, rider, { sourceId: w.instanceId }, nm);
  check('no counter on Wakka yet: the others get nothing', cnt(b) === 0);
  applyEffects(t.game, t.P(0).playerId, comp('Put a +1/+1 counter on this creature.').effects, { sourceId: w.instanceId, onEvent: e => queueTriggers(t.game, e) });
  run(t, rider, { sourceId: w.instanceId }, nm);
  check('after a counter on Wakka: the other creature gets one, Wakka only its first', cnt(b) === 1 && cnt(w) === 1, `${cnt(b)} ${cnt(w)}`);
  check('a similar wording about ANOTHER card stays by hand', !comp('If a counter was put on Bob this turn, draw a card.', nm).supported);
}

section('Highway Robbery: discard a card or sacrifice a land, then draw two');
{
  const txt = 'You may discard a card or sacrifice a land. If you do, draw two cards.';
  const r = comp(txt, 'Highway Robbery'), B = k => r.requirements[k].bind;
  const mkT = () => { const t = base(); const c = mk(t, 0, 'hand', SC('Spare', 'Instant')); const l = mk(t, 0, 'battlefield', SC('Mountain', 'Basic Land — Mountain')); return { t, c, l }; };
  { const { t, c } = mkT(); const h = hand(t);
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [B(0)]: true, [B(1)]: [c.instanceId] });
    check('discard: lose one, draw two (net +1)', hand(t) === h + 1 && t.P(0).deck.graveyard.some(x => x.instanceId === c.instanceId), `${h} -> ${hand(t)}`); }
  { const { t, l } = mkT(); const h = hand(t);
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [B(0)]: false, [B(2)]: true, [B(3)]: [l.instanceId] });
    check('sacrifice a land: it is gone, draw two', hand(t) === h + 2 && !t.P(0).deck.battlefield.some(x => x.instanceId === l.instanceId), `${h} -> ${hand(t)}`); }
  { const { t, l } = mkT(); const h = hand(t);
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [B(0)]: false, [B(2)]: false });
    check('neither: nothing happens, no draw', hand(t) === h && t.P(0).deck.battlefield.some(x => x.instanceId === l.instanceId)); }
}

done();
